-- Owner approved immediate publication and enforcement on 2026-12-31.
-- Keep the original manuscript and all existing user decisions intact.
UPDATE policy_versions
SET status='published', published_at=unixepoch(), effective_at=unixepoch()
WHERE id='terms:1.0' AND policy_type='terms' AND version='1.0'
  AND status='draft' AND published_at IS NULL AND effective_at IS NULL
  AND requires_reacceptance=1
  AND content_hash='3c3fb6a49272445d993c86bf27072df9351e00e201d230b26ac16fdc27022479';
