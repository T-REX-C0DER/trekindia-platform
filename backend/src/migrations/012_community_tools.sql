CREATE TABLE IF NOT EXISTS community_post_drafts (
  user_id BIGINT PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
  draft JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS community_post_reports (
  post_id BIGINT NOT NULL REFERENCES community_posts(post_id) ON DELETE CASCADE,
  reporter_id BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, reporter_id)
);
