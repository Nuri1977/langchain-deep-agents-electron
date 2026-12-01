import { MemorySaver } from '@langchain/langgraph'

// Every agent shares one checkpointer, so a thread keeps its history
// even when you switch models. In memory for now; Lesson 07 makes it last.
export const checkpointer = new MemorySaver()
