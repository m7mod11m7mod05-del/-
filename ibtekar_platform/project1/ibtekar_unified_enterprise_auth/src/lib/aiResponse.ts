export function extractAiContent(data: any): string {
  if (!data) return "";
  if (typeof data === "string") {
    const trimmed = data.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("data:")) {
      return trimmed
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data: ") && !line.includes("[DONE]"))
        .map((line) => {
          try {
            const parsed = JSON.parse(line.slice(6));
            return parsed?.choices?.[0]?.delta?.content ?? parsed?.choices?.[0]?.message?.content ?? parsed?.message ?? parsed?.response ?? "";
          } catch {
            return "";
          }
        })
        .join("");
    }
    try {
      return extractAiContent(JSON.parse(trimmed));
    } catch {
      return trimmed;
    }
  }
  return (
    data.message ??
    data.response ??
    data.content ??
    data.text ??
    data.choices?.[0]?.message?.content ??
    data.choices?.[0]?.delta?.content ??
    ""
  );
}
