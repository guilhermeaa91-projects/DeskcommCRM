import { describe, expect, it } from "vitest";

import {
  TEXTO_CITADO_MAX,
  lerCitacaoSemLinha,
  metadataDaCitacaoSemLinha,
  resumoDaCitacaoSemLinha,
} from "./citacao-sem-linha";

const t = (s: string) => s;

describe("metadataDaCitacaoSemLinha — o que vai para o banco", () => {
  it("nada a guardar: objeto vazio (a linha sai como sairia sem citação)", () => {
    expect(metadataDaCitacaoSemLinha(null)).toEqual({});
    expect(metadataDaCitacaoSemLinha({ texto: "   ", midia: null })).toEqual({});
  });

  it("texto e mídia, com o nome do arquivo limpo de caracteres invisíveis", () => {
    expect(
      metadataDaCitacaoSemLinha({ texto: " oi ", midia: { type: "document", filename: "‮tabela.pdf" } }),
    ).toEqual({ reply_to_body: "oi", reply_to_media: { type: "document", filename: "tabela.pdf" } });
  });

  it("tipo fora do vocabulário não é gravado", () => {
    expect(metadataDaCitacaoSemLinha({ texto: null, midia: { type: "poll" as never } })).toEqual({});
  });

  it("texto longo tem teto", () => {
    const r = metadataDaCitacaoSemLinha({ texto: "a".repeat(TEXTO_CITADO_MAX + 50), midia: null });
    expect((r.reply_to_body as string).length).toBe(TEXTO_CITADO_MAX);
  });
});

describe("lerCitacaoSemLinha — a leitura é por VALOR (JSONB é entrada de fora)", () => {
  it("lê o que a gravação escreveu", () => {
    expect(lerCitacaoSemLinha({ reply_to_media: { type: "image" } })).toEqual({ texto: null, midia: { type: "image" } });
  });
  it("formas inválidas viram null", () => {
    expect(lerCitacaoSemLinha(null)).toBeNull();
    expect(lerCitacaoSemLinha({ reply_to_body: 42, reply_to_media: "document" })).toBeNull();
    expect(lerCitacaoSemLinha({ reply_to_media: { type: "<script>" } })).toBeNull();
  });
});

describe("resumoDaCitacaoSemLinha — o que a bolha mostra", () => {
  it("texto puro", () => {
    expect(resumoDaCitacaoSemLinha({ texto: "quanto custa?", midia: null }, t)).toBe("quanto custa?");
  });
  it("documento com nome", () => {
    expect(resumoDaCitacaoSemLinha({ texto: null, midia: { type: "document", filename: "tabela.pdf" } }, t)).toBe(
      "Documento · tabela.pdf",
    );
  });
  it("imagem com legenda", () => {
    expect(resumoDaCitacaoSemLinha({ texto: "proposta", midia: { type: "image" } }, t)).toBe("Imagem: proposta");
  });
  it("a palavra do tipo passa pela tradução", () => {
    expect(resumoDaCitacaoSemLinha({ texto: null, midia: { type: "image" } }, (s) => (s === "Imagem" ? "Imagen" : s))).toBe(
      "Imagen",
    );
  });
});
