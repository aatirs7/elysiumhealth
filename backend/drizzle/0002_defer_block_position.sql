-- Make the block position uniqueness deferrable.
--
-- Templates replace all of their blocks in a single statement: one CTE deletes
-- the old rows and another inserts the new ones. That has to be one statement,
-- because the Neon HTTP driver has no interactive transactions and this needs
-- to be atomic.
--
-- The catch is that data modifying CTEs all run against the same snapshot, so
-- the unique index does not observe the DELETE before the INSERT is checked.
-- Re-inserting position 0 therefore collided with the position 0 that was
-- being deleted in the same statement.
--
-- Deferring the check to the end of the transaction fixes it. In autocommit a
-- statement is its own transaction, so the constraint is evaluated once the
-- delete and the insert have both been applied, against the final state.
--
-- This has to be a CONSTRAINT rather than an INDEX, because only constraints
-- can be deferred.

DROP INDEX IF EXISTS "template_blocks_position_key";

ALTER TABLE "template_blocks"
  ADD CONSTRAINT "template_blocks_position_key"
  UNIQUE ("template_id", "position")
  DEFERRABLE INITIALLY DEFERRED;
