<!-- Path index maintained by docs/维护索引.mjs -->
# Core/memoryservice · 代码地图

参见 [Core/memoryservice/AGENTS.md](AGENTS.md) 和[工程地图](../../docs/工程地图.md)。短路径从核心/OS 起算，另列中枢路径。源码声明与静态引用取自 AIDEBUG，Go 按包归纳。没有列出的关系仍可能由同包代码、运行注册、主题或进程消息建立。旧样式区域与场景备注供定位。用 code-atlas.py show 查全表，再以 trace、impact 和实窗复核。

## 文件与区域目录

### continuity.go

[Core/memoryservice/continuity.go](continuity.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`continuity`

引用方　`Core` 包

### contract_test.go

[Core/memoryservice/contract_test.go](contract_test.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestServiceRequiresExplicitHostDependenciesBeforeOpening`、`TestServiceUsesInjectedResourcesAndBudget`

### dream.go

[Core/memoryservice/dream.go](dream.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`dreamPrivate`、`dreamExcluded`、`memoryDreamWords`、`dream`

引用方　`Core` 包

### fast.go

[Core/memoryservice/fast.go](fast.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`transcriptRole`、`transcriptAppend`、`readableContinuity`、`fastMigrate`、`fastSnapshot`、`fastAppend`、`transcriptCover`、`transcriptPending`、`transcriptBacklog`、`transcriptSkip`

引用方　`Core` 包

### helpers_test.go

[Core/memoryservice/helpers_test.go](helpers_test.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`Message`、`transcriptRows`、`openMemoryStore`、`fastCall`

导入　`Agent/context` 包、`Contracts/protocol` 包

### history.go

[Core/memoryservice/history.go](history.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`transcriptHistoryCursorClause`、`transcriptHistory`、`transcriptHistoryOriginal`、`payloadOriginalText`

引用方　`Core` 包

### history_cursor_test.go

[Core/memoryservice/history_cursor_test.go](history_cursor_test.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestPACHistoryPagingConcurrentWrites`、`TestPACHistoryCursorBindsQueryAndScope`、`TestPACHistoryLegacyNumericCursorRemainsReadable`、`TestTranscriptHistoryPrefixSessionsAtSameTimestampNeverSkipRows`

### journal.go

[Core/memoryservice/journal.go](journal.go)

源码声明　`journalCalendar`

引用方　`Core` 包

### journal_test.go

[Core/memoryservice/journal_test.go](journal_test.go)

源码声明　`TestJournalCalendar`

### lookup.go

[Core/memoryservice/lookup.go](lookup.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`lookupSources`、`lookupCursor`、`lookup`、`memoryMatchExcerpt`

引用方　`Core` 包

### lookup_test.go

[Core/memoryservice/lookup_test.go](lookup_test.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMemoryLookupKeepsSourcesProjectsAndPaging`、`TestMemoryLookupEmptyPageCanReachEarlierOriginal`、`TestMemoryLookupBoundsAndLegacyScope`、`TestDeepSnippetAndDeepSearchCaseExpansionNoPanic`、`TestMemoryMatchExcerptUnicodeExpansionAndDeepSearchLikeEscaping`、`TestTermsAndLookupRetainMixedCJKAndASCIITokens`、`TestDeepSearchAndTranscriptRangeIsolateProjectsAndEnforceStrictInts`

### pac.go

[Core/memoryservice/pac.go](pac.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`pacContentLimit`、`pacIDs`、`pacVisible`、`pacView`、`pacInsert`、`pacMigrate`、`pacCall`、`pacCommit`、`pacSnapshot`、`pacProfile`、`pacSearch`、`pacOriginal`

引用方　`Core` 包

### pac_history.go

[Core/memoryservice/pac_history.go](pac_history.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`historyCursor`、`memorySourceRole`、`memoryHistoryQueryKey`、`pacHistory`、`memSource`

引用方　`Core` 包

### pac_test.go

[Core/memoryservice/pac_test.go](pac_test.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`pacTestStore`、`pacTestTranscript`、`pacTestSeal`、`TestPACSealReplayHierarchyAndProjectIsolation`、`TestPACOriginalPaginationPreservesLongToolPayload`、`TestPACFailureRollsBackAndConcurrentMergeCannotConsumeTwice`、`TestPACLegacyMigrationIsIdempotentAndKeepsDiarySources`、`TestPACSchemaUpgradeMakesConsistentBackup`、`TestPACUnsealedHistoryRemainsDiscoverableAndScoped`、`TestPACHistoryMultiTermAllConstraintsAndPaging`、`TestPacOriginalMissingRowCleanError`

### projects.go

[Core/memoryservice/projects.go](projects.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`ExistingProjects`

引用方　`Core` 包

### schema.sql

[Core/memoryservice/schema.sql](schema.sql) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

区域：初始化与声明；直接阅读源码。

### source_role_test.go

[Core/memoryservice/source_role_test.go](source_role_test.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TestMemorySourceRoleFiltersBeforeScanAndPreservesOtherSources`、`TestPACHistoryCursorTiesAcrossSessions`

### stage101_isolation_test.go

[Core/memoryservice/stage101_isolation_test.go](stage101_isolation_test.go)

源码声明　`TestTranscriptRowsKeywordRedactionPreservesValidJSON`、`TestTranscriptHistoryAndOriginalEnforceProjectIsolation`

导入　`Contracts/protocol` 包

### stage114_isolation_test.go

[Core/memoryservice/stage114_isolation_test.go](stage114_isolation_test.go)

源码声明　`TestFastMemoryAndTranscriptActionsEnforceProjectIsolation`

### store.go

[Core/memoryservice/store.go](store.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`memorySchema`、`Store`、`memorySQL`、`Row`、`memoryRow`、`Options`、`memorySQLiteDSN`、`Open`、`Close`、`memoryRows`、`memoryOne`、`memoryExec`、`String`、`Int`、`memStrictInt`、`memClamp` 等 40 项

导入　`Contracts/storage` 包

引用方　`Core` 包

### store_pragma_test.go

[Core/memoryservice/store_pragma_test.go](store_pragma_test.go)

源码声明　`TestMemoryStoreSQLitePragmasPersistAcrossReconnectAndSpecialPath`、`TestMemoryStoreInMemoryDSNAppliesPragmas`

### store_test.go

[Core/memoryservice/store_test.go](store_test.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`nativeMemory`、`memoryCall`、`TestNativeMemoryConnectionsCASCorrectionForgetAndReplay`、`TestNativeMemoryIdempotencyIsolationAndRevision`、`TestNativeDreamLeaseDeliveryAndPreStartBoundary`、`TestMemoryStoreConcurrentWALReadDuringWrite`、`TestTranscriptPendingPreservesContiguousTailOnBudgetOverflow`、`TestDreamWriteRedactsExpandedMemorySecrets`、`BenchmarkMemoryStoreStatus`

### subconscious.go

[Core/memoryservice/subconscious.go](subconscious.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`memIDs`、`memPlaceholders`、`fastOrganize`、`dreamWrite`、`dreamState`、`diaryView`、`diaryList`、`diaryRead`、`diaryMark`、`lowerByteOffsetToRuneIndex`、`deepSnippet`、`deepScore`、`deepSearch`、`doubleArgs`、`transcriptRange`

引用方　`Core` 包

### transcript.go

[Core/memoryservice/transcript.go](transcript.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`TranscriptRow`、`redactJSONValue`、`redactJSONStringValues`、`TranscriptRows`、`utf8Prefix`

导入　`Contracts/protocol` 包

引用方　`Core` 包

### values.go

[Core/memoryservice/values.go](values.go) · core.memoryservice · 环0 · 自有源码，顶部注释链由本工具维护

源码声明　`rawJSON`、`newID`、`memString`、`memInt`、`memoryTerms`

导入　`Contracts/protocol` 包

引用方　`Core` 包

### wave102_store_test.go

[Core/memoryservice/wave102_store_test.go](wave102_store_test.go)

源码声明　`TestWave102MemoryOpenRejectsNonRegularSidecarAndBacksUpV1Privately`
