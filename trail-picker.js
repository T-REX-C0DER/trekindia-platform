// The map catalog contains lightweight route records, with the same IDs as trek detail.
let trailCatalog;
function loadTrailPicker() {
  return trailCatalog ??= fetch('/api/treks/map')
    .then(response => response.json())
    .then(result => result.data.map(row => ({
      id: row.trek_id,
      slug: row.slug,
      name: row.name,
      state: row.state,
      difficulty: row.difficulty || 'Unlisted',
      altitude: row.elevation_m ? Number(row.elevation_m).toLocaleString('en-IN') + ' m' : '—',
      duration: row.duration_label || (row.duration_hours ? row.duration_hours + ' h' : '—'),
      image: '/Nature.jpg'
    })))
    .catch(error => {
      trailCatalog = null;
      throw error;
    });
}
