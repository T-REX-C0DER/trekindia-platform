-- TrekIndia Migration 010: Update Visual Intelligence Embeddings to 576 Dimensions (PyTorch MobileNetV3)
-- Replaces previous 64-dim / 32-dim mock heuristic vectors with genuine deep visual embeddings.

-- 1. Ensure dimensions default is 576
ALTER TABLE trek_image_embeddings ALTER COLUMN dimensions SET DEFAULT 576;
ALTER TABLE trek_image_embeddings ALTER COLUMN model_name SET DEFAULT 'trekindia-vision-mobilenet-v3';
ALTER TABLE trek_image_embeddings ALTER COLUMN model_version SET DEFAULT '2.0.0';

-- Preserve existing vectors. Search filters by dimension until re-indexing is complete.
