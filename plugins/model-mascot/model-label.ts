import type { MascotId } from "./mascots.js";

// Treat short adjacent numbers as a version. Keep dates and sizes intact.
function words(value: string, preserveCase = false): string {
  const parts =
    value.match(
      /\d{4}-\d{2}-\d{2}|v?\d{1,2}[-_]\d{1,2}(?=$|[-_\s])|[^-_\s]+/gi,
    ) ?? [];
  return parts
    .map((part) => {
      if (/^v?\d{1,2}[-_]\d{1,2}$/i.test(part))
        return part.toUpperCase().replace(/[-_]/, ".");
      if (
        /^(swe|aws|mai|ai|llm|moe|vl|xl|oss|api|ocr|\d+(?:\.\d+)?[bkmt])$/i.test(
          part,
        )
      )
        return part.toUpperCase();
      if (/^ioa$/i.test(part)) return "iOA";
      if (preserveCase && /[a-z][A-Z]/.test(part)) return part;
      return part
        .toLowerCase()
        .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
    })
    .join(" ");
}

function modelName(id: string, mascot: MascotId | undefined): string {
  const name =
    id
      .split("/")
      .pop()
      ?.replace(/^custom-local:|:cloud$/gi, "")
      .trim() || id;
  // Aina does not identify the model family.
  const fullName = mascot === "aina";
  switch (name.toLowerCase()) {
    case "auto":
    case "auto-smart":
      return "Auto";
    case "hy4std":
      return "Hy4";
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
    /^(claude|gemini|deepseek|glm|kimi|grok|qwen|minimax|mimo)(?=[- _\d]|$)/i.exec(
      name,
    );
  if (!family) {
    // Keep intentionally styled aliases such as MyCustom-ABC verbatim.
    if (/^[A-Za-z]+-[A-Z]+$/.test(name) && /[a-z][A-Z]/.test(name)) return name;
    return words(name, true) || name;
  }
  const variant = words(name.slice(family[1].length));
  switch (family[1].toLowerCase()) {
    case "claude":
      return fullName && variant ? "Claude " + variant : variant || "Claude";
    case "gemini":
      return fullName && variant ? "Gemini " + variant : variant || "Gemini";
    case "minimax":
      return ("MiniMax " + variant.replace(/ iOA$/, "")).trim();
    case "mimo":
      return ("Xiaomi MiMo " + variant).trim();
    case "glm":
      return variant
        ? "GLM-" + variant.replace(/^(\d+)p(\d+)/, "$1.$2")
        : "GLM";
    case "qwen":
      return "Qwen" + variant.replace(/^([^0-9])/, " $1");
    case "deepseek":
      return ("DeepSeek " + variant.replace(/^V41\b/, "V4.1")).trim();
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
  translateLevel?: (level: string) => string,
) {
  if (!model?.trim()) return null;
  const raw = model.trim();
  const embedded =
    /\s*\((low|medium|high|extra high|xhigh|max|minimal|none)\)$/i.exec(raw);
  const base = embedded ? raw.slice(0, embedded.index) : raw;
  const context = /(?:\[(?:context=)?(\d+[km])\]|@(\d+[km]))$/i.exec(base);
  const size = context?.[1] ?? context?.[2];
  const label = modelName(
    context ? base.slice(0, context.index) : base,
    mascot,
  );
  const name = size ? label + " (" + size.toUpperCase() + ")" : label;
  const level = words(reasoning?.trim() || embedded?.[1] || "").replace(
    /^X ?High$/i,
    "Extra High",
  );
  return level ? name + " · " + (translateLevel?.(level) ?? level) : name;
}
