/**
 * A CITAÇÃO CUJA ORIGINAL NÃO ESTÁ NO CRM.
 *
 * O "responder em cima" do WhatsApp aponta para uma mensagem pelo id. Quando a
 * original está gravada na mesma conversa, a ingestão grava o ponteiro
 * (`messages.reply_to_message_id`, #2474) e a tela desenha o fio a partir dela.
 * Só que a original muitas vezes NÃO está: foi trocada antes de o número ser
 * conectado, antes de a conversa existir no CRM, ou é um arquivo que o atendente
 * mandou do próprio aparelho num momento em que a sessão estava fora. Medido numa
 * instalação real (21 dias, uma organização recém-conectada): 27 de 59 respostas
 * citadas chegaram assim.
 *
 * Nesse caso o provedor ainda manda O QUE foi citado — o texto, ou o tipo e o
 * nome do arquivo. Este módulo é o contrato dessa cópia em `messages.metadata`:
 *
 * - `reply_to_body`  — o texto citado (a chave já era gravada desde o #2474);
 * - `reply_to_media` — `{ type, filename? }` quando a citada é mídia.
 *
 * As duas só são gravadas quando NÃO há ponteiro: com a linha resolvida, a
 * citada no banco é a fonte da verdade (uma edição posterior mudaria o que a tela
 * mostra, e a cópia ficaria velha).
 *
 * Neutro de provedor de propósito: quem extrai do payload é a ingestão de cada
 * canal; daqui para baixo (gravação de grupo, tela) ninguém conhece o formato do
 * provedor.
 */
import { nomeDeArquivoLimpo } from "@/lib/messaging/media/nome-de-arquivo";
import { ROTULO_DO_TIPO } from "@/lib/messaging/previa-da-mensagem";

export const CHAVE_DO_TEXTO_CITADO = "reply_to_body" as const;
export const CHAVE_DA_MIDIA_CITADA = "reply_to_media" as const;

/** Os tipos de mídia que uma citação pode carregar — o vocabulário de `messages.type`. */
export const TIPOS_DE_MIDIA_CITADA = ["image", "video", "audio", "document", "sticker"] as const;
export type TipoDeMidiaCitada = (typeof TIPOS_DE_MIDIA_CITADA)[number];

export interface MidiaCitada {
  type: TipoDeMidiaCitada;
  filename?: string;
}

export interface CitacaoSemLinha {
  texto: string | null;
  midia: MidiaCitada | null;
}

/** Teto do texto citado guardado. A tela mostra duas linhas; o resto é peso morto no JSONB. */
export const TEXTO_CITADO_MAX = 1000;

function textoLimpo(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = Array.from(v.trim()).slice(0, TEXTO_CITADO_MAX).join("").trim();
  return t ? t : null;
}

function midiaValida(v: unknown): MidiaCitada | null {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (!(TIPOS_DE_MIDIA_CITADA as readonly unknown[]).includes(o.type)) return null;
  const filename = nomeDeArquivoLimpo(o.filename);
  return { type: o.type as TipoDeMidiaCitada, ...(filename ? { filename } : {}) };
}

/**
 * O pedaço de `metadata` da citação sem linha. Objeto vazio quando não há o que
 * guardar — e aí a linha sai byte a byte como sairia sem citação.
 */
export function metadataDaCitacaoSemLinha(c: CitacaoSemLinha | null): Record<string, unknown> {
  if (!c) return {};
  const texto = textoLimpo(c.texto);
  const midia = midiaValida(c.midia);
  return {
    ...(texto ? { [CHAVE_DO_TEXTO_CITADO]: texto } : {}),
    ...(midia ? { [CHAVE_DA_MIDIA_CITADA]: midia } : {}),
  };
}

/**
 * Lê a cópia de volta, por VALOR (o JSONB é entrada de fora). `null` quando não
 * há nada utilizável — é isso que separa "desenhe a citação" de "não há citação".
 */
export function lerCitacaoSemLinha(metadata: unknown): CitacaoSemLinha | null {
  if (typeof metadata !== "object" || metadata === null) return null;
  const m = metadata as Record<string, unknown>;
  const texto = textoLimpo(m[CHAVE_DO_TEXTO_CITADO]);
  const midia = midiaValida(m[CHAVE_DA_MIDIA_CITADA]);
  if (!texto && !midia) return null;
  return { texto, midia };
}

/**
 * O rótulo de uma mídia citada: "Documento · tabela.pdf", ou só "Imagem" quando
 * não há nome. A palavra do tipo é a MESMA da prévia e do balão
 * (`ROTULO_DO_TIPO`), que já tem tradução no dicionário — nenhuma palavra nova.
 */
export function rotuloDaMidiaCitada(midia: MidiaCitada, t: (texto: string) => string): string {
  const tipo = t(ROTULO_DO_TIPO[midia.type] ?? midia.type);
  return midia.filename ? `${tipo} · ${midia.filename}` : tipo;
}

/**
 * O que a citação sem linha mostra na bolha. Texto puro vence; mídia com
 * legenda vira "Documento · nome.pdf: legenda"; mídia sem texto, só o rótulo.
 */
export function resumoDaCitacaoSemLinha(c: CitacaoSemLinha, t: (texto: string) => string): string {
  if (!c.midia) return c.texto ?? "";
  const rotulo = rotuloDaMidiaCitada(c.midia, t);
  return c.texto ? `${rotulo}: ${c.texto}` : rotulo;
}
