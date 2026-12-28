import type { MascotId } from "./mascots.js";

function words(value: string): string {
  return value
    .replace(/[-_\s]+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function modelName(id: string, mascot: MascotId | undefined): string {
  const name =
    id
      .split("/")
      .pop()
      ?.replace(/:cloud$/i, "")
      .trim() || id;
  // Aina does not identify the model family.
  const fullName = mascot === "aina";
  switch (name.toLowerCase()) {
    case "auto":
    case "auto-smart":
      return "Auto";
    case "hy4std":
      return "Hy4";
    case "echo":
      return "Echo";
  }
  const hy = /^hy(\d[\d.]*)(.*)$/i.exec(name);
  if (hy) return ("Hy" + hy[1] + " " + words(hy[2])).trim();
  const gpt = /^gpt[-_ ]?(\d[\d.]*o?)(.*)$/i.exec(name);
  if (gpt)
    return [(fullName ? "GPT-" : "") + gpt[1].toLowerCase(), words(gpt[2])]
      .filter(Boolean)
      .join(" ");
  const omni = /^(o\d+)(.*)$/i.exec(name);
  if (omni)
    return omni[1].toLowerCase() + (omni[2] ? " " + words(omni[2]) : "");

  const family =
    /^(claude|gemini|deepseek|glm|kimi|grok|qwen|minimax|mimo|composer)(?=[- _\d]|$)/i.exec(
      name,
    );
  if (!family) return name;
  const variant = words(name.slice(family[1].length));
  switch (family[1].toLowerCase()) {
    case "claude": {
      const version = variant.replace(/(\d+) (\d+)$/, "$1.$2");
      return fullName && version ? "Claude " + version : version || "Claude";
    }
    case "gemini":
      return fullName && variant ? "Gemini " + variant : variant || "Gemini";
    case "minimax":
      return ("MiniMax " + variant.replace(/ Ioa$/, "")).trim();
    case "mimo":
      return ("Xiaomi MiMo " + variant).trim();
    case "composer":
      return ("Composer " + variant).trim();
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

export function modelLabel(
  model?: string | null,
  reasoning?: string | null,
  mascot?: MascotId,
) {
  if (!model?.trim()) return null;
  const raw = model.trim();
  const embedded =
    /\s*\((low|medium|high|extra high|xhigh|max|minimal|none)\)$/i.exec(raw);
  const name = modelName(embedded ? raw.slice(0, embedded.index) : raw, mascot);
  const level = words(reasoning?.trim() || embedded?.[1] || "").replace(
    /^X ?High$/i,
    "Extra High",
  );
  return level ? name + " · " + level : name;
}
