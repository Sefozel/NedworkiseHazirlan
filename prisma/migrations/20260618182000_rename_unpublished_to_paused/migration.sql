-- Rename the temporary unpublished lifecycle value to the product-level PAUSED state.

UPDATE "JobAnalysis"
SET "publicationStatus" = 'PAUSED'
WHERE "publicationStatus" = 'UNPUBLISHED_FROM_PUBLIC';
