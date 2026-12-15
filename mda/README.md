# Forge Agent, hosted (Lesson 33)

The same agent as the desktop app, deployed as a LangSmith Managed Deep Agent.

```bash
cd mda
pnpm install
pnpm build    # compiles the project; nothing leaves your computer
pnpm deploy   # uploads to your LangSmith workspace (needs LANGSMITH_API_KEY and GOOGLE_API_KEY)
```

Keys go in your shell or in `mda/.env`, which is never committed.

Then, in the desktop app, open **Keys**, choose **Hosted** and paste the deployment URL that
`mda deploy` prints. Chats now run in LangSmith; switch back to **Local** at any time.
