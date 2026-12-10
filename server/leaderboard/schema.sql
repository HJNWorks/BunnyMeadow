-- One row per player per stored board, holding that player's best.
-- Story boards hold ms (lower wins); Endless and Bunny Jump hold metres (higher wins).
CREATE TABLE IF NOT EXISTS runs (
  player TEXT NOT NULL,
  board TEXT NOT NULL,
  value INTEGER NOT NULL,
  name INTEGER NOT NULL,
  seed INTEGER,
  at TEXT NOT NULL,
  PRIMARY KEY (player, board)
);

CREATE INDEX IF NOT EXISTS runs_board_value ON runs (board, value);
