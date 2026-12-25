import { query } from '../config/database.js';

// Keep ingredient choices and shopping lists in sync, including on long trips.
function mealIdeas(trek, days, diet, intensity) {
  const proteins = {
    Vegetarian: 'paneer',
    Vegan: 'tofu',
    Jain: 'plain paneer',
    'Non-Vegetarian': 'cooked chicken'
  };
  const protein = proteins[diet];
  const extra = intensity === 'Intense' ? ' with an extra flatbread' : '';
  const morning = intensity === 'Light' ? 'Raisins' : 'Dates and roasted chickpeas';
  const breakfasts = ['Oats with raisins', 'Poha with peas', 'Millet porridge with dates'];
  const lunches = ['Rice and lentils', 'Chickpea and cucumber wraps', 'Millet and peas'];
  const dinners = ['Rice bowl', 'Flatbread', 'Millet bowl'];
  const daily_meals = Array.from({ length: days }, (_, i) => ({
    day: i + 1,
    stage: i === 0 ? 'Departure' : i === days - 1 ? 'Return' : 'On the trail',
    breakfast: { name: breakfasts[i % 3] },
    trail_snack_morning: { name: morning },
    lunch: { name: lunches[i % 3] + extra },
    trail_snack_afternoon: { name: i % 2 ? 'Dates' : 'Puffed rice and raisins' },
    dinner: { name: dinners[i % 3] + ' with ' + protein + ' and peas' }
  }));
  return {
    summary: diet + ' meal ideas for ' + trek.trek_name + ' · ' + days + (days === 1 ? ' day' : ' days'),
    daily_meals,
    shopping_list: [
      { category: 'Grains', items: ['Oats', 'Rice', 'Puffed rice', 'Flatbread', ...(days > 1 ? ['Poha'] : []), ...(days > 2 ? ['Millet'] : [])] },
      { category: 'Meal ingredients', items: [protein, 'Peas', 'Lentils', 'Chickpeas', ...(days > 1 ? ['Cucumber'] : [])] },
      { category: 'Snacks', items: ['Dates', 'Raisins', 'Roasted chickpeas'] }
    ],
    packing_checklist: ['Food storage containers', 'Reusable cutlery', 'Waste bags'],
    hydration_guideline: 'Confirm safe refill points and plan water for cooking.',
    notes: 'Adapt portions and check ingredients for your diet. Confirm cooking and cold storage with your operator. These ideas do not screen for allergens.'
  };
}

export async function generateNutritionPlan({
  trekId,
  trekSlug,
  durationDays = null,
  dietType = 'Vegetarian',
  activityIntensity = 'Moderate',
  allergies = [],
  facilities = 'campsite_kitchen', // dhabas, campsite_kitchen, self_supported
  foodCarryingStyle = 'lightweight_pack',
  userId = null
}) {
  // 1. Fetch Trek Details
  let trekQuery = `SELECT t.*, s.state_name FROM treks t LEFT JOIN states s ON t.state_id = s.state_id`;
  let trekRes;
  if (trekId) {
    trekRes = await query(`${trekQuery} WHERE t.trek_id = $1`, [trekId]);
  } else if (trekSlug) {
    trekRes = await query(`${trekQuery} WHERE t.slug = $1`, [trekSlug]);
  } else {
    throw new Error('Trek ID or slug is required.');
  }

  if (trekRes.rows.length === 0) {
    throw new Error('Trek not found in database.');
  }

  const trek = trekRes.rows[0];

  const labelDays = trek.duration_label?.match(/(\d+)\s*Day/i)?.[1];
  const days = Number(durationDays ?? labelDays ?? Math.max(1, Math.ceil(Number(trek.duration_hours || 7) / 7)));
  if (!Number.isInteger(days) || days < 1 || days > 90 ||
      !['Vegetarian', 'Vegan', 'Jain', 'Non-Vegetarian'].includes(dietType) ||
      !['Light', 'Moderate', 'Intense'].includes(activityIntensity)) {
    throw Object.assign(new Error('Choose 1 to 90 days and a supported diet and activity level.'), { statusCode: 400 });
  }
  if (!Array.isArray(allergies) || allergies.length) {
    throw Object.assign(new Error('Allergy screening is unavailable. Please consult a qualified dietitian.'), { statusCode: 400 });
  }
  const maxElev = Math.max(Number(trek.elevation_m) || 0, Number(trek.highest_point_m) || 0);
  const planData = mealIdeas(trek, days, dietType, activityIntensity);

  // Calculate estimated food expenses (calibrated with Cost Intelligence benchmarks)
  const estCostPerDay = dietType.toLowerCase().includes('vegan') ? 550 : 450;
  const totalFoodCost = Math.round(days * estCostPerDay);
  planData.estimated_food_expense_inr = totalFoodCost;

  // 3. Persist to PostgreSQL if authenticated
  let planId = null;
  if (userId) {
    try {
      const insRes = await query(
        `INSERT INTO nutrition_plans (
           user_id, trek_id, duration_days, diet_type, activity_intensity,
           allergies, facilities, food_carrying_style,
           daily_meals, shopping_list, packing_checklist, estimated_food_cost_inr, hydration_guideline
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING plan_id`,
        [
          userId,
          trek.trek_id,
          days,
          dietType,
          activityIntensity,
          allergies,
          facilities,
          foodCarryingStyle,
          JSON.stringify(planData.daily_meals || []),
          JSON.stringify(planData.shopping_list || []),
          JSON.stringify(planData.packing_checklist || []),
          totalFoodCost,
          planData.hydration_guideline
        ]
      );
      planId = insRes.rows[0].plan_id;
    } catch (dbErr) {
      console.warn('[NutritionPlanner] Could not persist nutrition plan:', dbErr.message);
    }
  }

  return {
    success: true,
    plan_id: planId,
    trek: {
      trek_id: trek.trek_id,
      name: trek.trek_name,
      slug: trek.slug,
      state: trek.state_name,
      elevation_m: maxElev
    },
    plan_parameters: {
      duration_days: days,
      diet_type: dietType,
      activity_intensity: activityIntensity,
      allergies: allergies,
      facilities,
      food_carrying_style: foodCarryingStyle
    },
    nutrition_plan: planData,
    connected_cost_estimate: {
      total_food_cost_inr: totalFoodCost,
      per_day_inr: estCostPerDay,
      currency: 'INR'
    },
    disclaimer: 'TrekIndia Nutrition Planner offers educational recommendations for general wilderness trekking and does not substitute for personalized clinical dietetic guidance.'
  };
}

/**
 * Retrieve saved nutrition plan by ID
 */
export async function getNutritionPlanById(planId, currentUserId = null) {
  const res = await query(
    `SELECT np.*, t.trek_name, t.slug AS trek_slug
     FROM nutrition_plans np
     JOIN treks t ON np.trek_id = t.trek_id
     WHERE np.plan_id = $1 AND np.user_id = $2`,
    [planId, currentUserId]
  );
  if (res.rows.length === 0) {
    throw Object.assign(new Error('Nutrition plan not found.'), { statusCode: 404 });
  }
  return res.rows[0];
}

/**
 * List user's saved nutrition plans
 */
export async function getUserNutritionPlans(userId) {
  const res = await query(
    `SELECT np.*, t.trek_name, t.slug AS trek_slug
     FROM nutrition_plans np
     JOIN treks t ON np.trek_id = t.trek_id
     WHERE np.user_id = $1
     ORDER BY np.created_at DESC`,
    [userId]
  );
  return res.rows;
}
