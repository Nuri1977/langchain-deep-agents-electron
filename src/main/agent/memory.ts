import { app } from 'electron'
import { join } from 'node:path'
import { SqliteSaver } from '@langchain/langgraph-checkpoint-sqlite'

// Lesson 07: threads live in a SQLite file in the user data folder,
// so every conversation survives a restart.
export const DB_PATH = join(app.getPath('userData'), 'forge.db')

// Every agent shares one checkpointer, so a thread keeps its history
// even when you switch models.
export const checkpointer = SqliteSaver.fromConnString(DB_PATH)
