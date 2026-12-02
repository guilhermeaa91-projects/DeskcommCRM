import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { MessageBubble } from "@/components/inbox/MessageBubble";
import type { Message } from "@/lib/types/messaging";

/**
 * A RESPOSTA CITANDO UMA MENSAGEM QUE NÃO ESTÁ NO CRM.
 *
 * Caso real que originou isto: o cliente respondeu "pode seguir essa tabela"
 * em cima de um PDF de tabela de preços (aqui com nome inventado), que
 * a equipe tinha mandado antes de a conversa existir no CRM. No celular a
 * resposta aparece pendurada no PDF; no inbox, aparecia solta — e a atendente
 * não tinha como saber QUAL tabela.
 *
 * A ingestão já guardava o texto citado (`metadata.reply_to_body`, #2474) e
 * agora guarda também a mídia citada (`metadata.reply_to_media`); nenhuma tela
 * lia nenhuma das duas. Este arquivo prova pelo que aparece renderizado.
 */

function msg(over: Partial<Message> = {}): Message {
  return {
    id: "m1",
    organization_id: "o1",
    conversation_id: "c1",
    channel_session_id: "s1",
    contact_id: "ct1",
    external_id: null,
    type: "text",
    direction: "inbound",
    status: "delivered",
    ack: null,
    error_code: null,
    error_message: null,
    body: "Pode usar essa tabela",
    media_url: null,
    media_mime: null,
    media_size_bytes: null,
    media_storage_path: null,
    sent_via: "external_device",
    sent_by_user_id: null,
    sent_at: "2026-11-30T18:45:00.000Z",
    delivered_at: null,
    read_at: null,
    metadata: null,
    edited_at: null,
    revoked_at: null,
    reply_to_message_id: null,
    created_at: "2026-11-30T18:45:00.000Z",
    ...over,
  } as Message;
}

const PDF = { type: "document", filename: "TABELA DE PREÇO EXEMPLO 01-01-26.pdf" };

describe("citação cuja original não está no CRM", () => {
  it("a mídia citada aparece com o tipo e o nome do arquivo", () => {
    render(<MessageBubble message={msg({ metadata: { reply_to_media: PDF } })} />);
    expect(screen.getByText("Mensagem citada")).toBeInTheDocument();
    expect(screen.getByTestId("citacao-sem-linha")).toHaveTextContent(
      "Documento · TABELA DE PREÇO EXEMPLO 01-01-26.pdf",
    );
  });

  it("o texto citado aparece (a chave já era gravada e nunca era lida)", () => {
    render(<MessageBubble message={msg({ metadata: { reply_to_body: "Itens 1, 2 e 3 para conferir" } })} />);
    expect(screen.getByTestId("citacao-sem-linha")).toHaveTextContent("Itens 1, 2 e 3 para conferir");
  });

  it("vale também para o que o atendente digitou no celular (outbound do aparelho)", () => {
    render(
      <MessageBubble
        message={msg({ direction: "outbound", status: "sent", metadata: { reply_to_body: "quanto custa?" } })}
      />,
    );
    expect(screen.getByTestId("citacao-sem-linha")).toHaveTextContent("quanto custa?");
  });

  it("linha enviada por integração (`system`) NÃO desenha a cópia: ali `metadata` é entrada do cliente", () => {
    // Uma integração mandaria `reply_to_body` no metadata do envio e a bolha
    // mostraria uma citação que ninguém fez. A cópia só vale quando quem a
    // gravou foi a ingestão do canal.
    render(
      <MessageBubble
        message={msg({ direction: "outbound", sent_via: "system", metadata: { reply_to_body: "forjada" } })}
      />,
    );
    expect(screen.queryByTestId("citacao-sem-linha")).toBeNull();
    expect(screen.queryByText("forjada")).toBeNull();
  });

  it("com ponteiro, o fio de sempre vence e a cópia não aparece em dobro", () => {
    render(
      <MessageBubble
        message={msg({ reply_to_message_id: "m0", metadata: { reply_to_body: "cópia velha" } })}
        citada={msg({ id: "m0", body: "o texto atual da original", direction: "outbound" })}
      />,
    );
    expect(screen.queryByTestId("citacao-sem-linha")).toBeNull();
    expect(screen.getByText("o texto atual da original")).toBeInTheDocument();
  });

  it("CONTROLE: mensagem sem citação não ganha bloco nenhum", () => {
    render(<MessageBubble message={msg()} />);
    expect(screen.queryByText("Mensagem citada")).toBeNull();
  });
});

describe("citada no CRM que é mídia sem legenda", () => {
  it("mostra o nome do arquivo em vez de \"(sem texto)\"", () => {
    render(
      <MessageBubble
        message={msg({ reply_to_message_id: "m0" })}
        citada={msg({
          id: "m0",
          type: "document",
          body: null,
          direction: "outbound",
          metadata: { media_filename: "TABELA DE PREÇO EXEMPLO 01-01-26.pdf" },
        })}
      />,
    );
    expect(screen.getByText("Documento · TABELA DE PREÇO EXEMPLO 01-01-26.pdf")).toBeInTheDocument();
    expect(screen.queryByText("(sem texto)")).toBeNull();
  });
});
