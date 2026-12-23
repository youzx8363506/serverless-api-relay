"""Call the relay with the OpenAI SDK (streaming)."""
import os

from openai import OpenAI

client = OpenAI(
    api_key=os.environ["OPENAI_API_KEY"],
    base_url=os.environ.get("RELAY_BASE_URL", "https://your-relay.example.com/v1"),
    default_headers={"x-proxy-token": os.environ.get("RELAY_TOKEN", "")},
)

stream = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "Say hello in one sentence."}],
    stream=True,
)
for chunk in stream:
    print(chunk.choices[0].delta.content or "", end="")
print()
