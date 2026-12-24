-- Full-text index, two rows per entry, kept in sync by the application:
--   rowid = entry.id * 2      audience 'people': the current revision (or the latest pending one)
--   rowid = entry.id * 2 + 1  audience 'agents': the reviewed revision, when it may be served
CREATE VIRTUAL TABLE `entry_search` USING fts5(
	`slug` UNINDEXED,
	`kind` UNINDEXED,
	`space` UNINDEXED,
	`audience` UNINDEXED,
	`title`,
	`summary`,
	`body`,
	`tags`,
	tokenize = 'porter unicode61 remove_diacritics 2',
	prefix = '2 3'
);
