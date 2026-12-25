/**
 * Banco SQLite na memória com a cara do `ctx.storage.sql` dos Durable Objects
 * (exec(sql, ...valores) → { toArray(), one() }), para o servidor local e os testes.
 * Usa o node:sqlite do próprio Node (22 ou mais novo), sem pacote nenhum.
 */
import { DatabaseSync } from 'node:sqlite';

export function bancoNaMemoria() {
  const banco = new DatabaseSync(':memory:');
  return {
    exec(sql, ...valores) {
      const linhas = banco.prepare(sql).all(...valores).map(l => ({ ...l }));
      return {
        toArray: () => linhas,
        one: () => {
          if (linhas.length !== 1) throw new Error('esperava uma linha');
          return linhas[0];
        },
      };
    },
  };
}
