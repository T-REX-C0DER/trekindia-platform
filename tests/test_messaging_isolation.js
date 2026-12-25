import assert from 'node:assert/strict';

// Use the real participant IDs and cookies from this run, independent of sequence values.
export async function checkMessagingIsolation(sender, recipient, outsider, conversationId) {
  const path = '/community/messages/conversations';
  assert.equal((await outsider.api(path)).count, 0);
  const first = await sender.api(path);
  assert.equal(first.count, 1);
  assert.equal(first.conversations[0].conversation_id, conversationId);
  const reverse = await recipient.api(path + '/direct', { participant_id: sender.id });
  assert.equal(reverse.conversation_id, conversationId);
  const thread = path + '/' + conversationId;
  await recipient.api(thread);
  await outsider.api(thread, null, 404);
  assert.equal((await outsider.api(path)).count, 0);
  console.log('Passed direct thread reuse, empty inbox and participant isolation');
}
