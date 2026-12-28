function words(value: string): string {
  return value
    .replace(/[-_\s]+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function modelName(id: string): string {
  const name =
    id
      .split("/")
      .pop()
      ?.replace(/:cloud$/i, "")
      .trim() || id;
  // Keep the version and variant, dropping the redundant GPT prefix.
  const gpt = /^gpt[-_ ]?(\d[\d.]*o?)(.*)$/i.exec(name);
  if (gpt)
    return [gpt[1].toLowerCase(), words(gpt[2])].filter(Boolean).join(" ");
  const omni = /^(o\d+)(.*)$/i.exec(name);
  if (omni)
    return omni[1].toLowerCase() + (omni[2] ? " " + words(omni[2]) : "");

  const family =
    /^(claude|gemini|deepseek|glm|kimi|grok|qwen)(?=[- _\d]|$)/i.exec(name);
  if (!family) return name;
  const variant = words(name.slice(family[1].length));
  switch (family[1].toLowerCase()) {
    case "claude":
      return variant.replace(/(\d+) (\d+)$/, "$1.$2") || "Claude";
    case "gemini":
      return variant || "Gemini";
    case "glm":
      return variant ? "GLM-" + variant : "GLM";
    case "qwen":
      return "Qwen" + variant.replace(/^([^0-9])/, " $1");
    case "deepseek":
      return ("DeepSeek " + variant).trim();
    case "kimi":
      return ("Kimi " + variant).trim();
    default:
      return ("Grok " + variant.replace(/ Build Fast$/, " Fast")).trim();
  }
}

export function modelLabel(model?: string | null, reasoning?: string | null) {
  if (!model?.trim()) return null;
  const raw = model.trim();
  const embedded =
    /\s*\((low|medium|high|extra high|xhigh|max|minimal|none)\)$/i.exec(raw);
  const name = modelName(embedded ? raw.slice(0, embedded.index) : raw);
  const level = words(reasoning?.trim() || embedded?.[1] || "").replace(
    /^X ?High$/i,
    "Extra High",
  );
  return level ? name + " · " + level : name;
}
