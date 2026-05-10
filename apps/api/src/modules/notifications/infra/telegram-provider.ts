type SendMessageInput = {
  botToken: string;
  chatId: string;
  text: string;
};

export async function telegramSendMessage(input: SendMessageInput): Promise<void> {
  const url = `https://api.telegram.org/bot${input.botToken}/sendMessage`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: input.chatId, text: input.text })
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Telegram send failed: ${res.status} ${text}`);
  }
}

