# Custom AI

Headless BB plugin (`custom-ai`) that registers the `custom` AI service for helper tasks (`thread-title` and `commit-message`) over any OpenAI-compatible, Anthropic, or Gemini HTTP API.

## Install

```sh
bb plugin install git:https://github.com/invclaw/bb-plugins.git@main --plugin custom-ai
```

## Usage

Configure the plugin in **Settings → Plugins → Custom AI** or via the CLI:

```sh
printf '%s\n' "$API_KEY" | bb custom-ai configure \
  --protocol openai-chat \
  --base-url https://api.openai.com/v1 \
  --model gpt-4o-mini \
  --api-key-stdin
bb custom-ai test
bb settings ai-services set thread-title custom
```

Local loopback servers (such as Ollama at `http://127.0.0.1:11434/v1`) do not require an API key.
