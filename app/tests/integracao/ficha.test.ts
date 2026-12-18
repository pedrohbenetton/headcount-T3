// Testes de integração da Tela 2 (ficha) contra o banco do docker compose.
import { afterAll, describe, expect, it } from "vitest";
import { pool, consultar } from "@/lib/db";
import { buscarFicha, idDaUrl } from "@/lib/consultas/ficha";
import { bancoDisponivel } from "../apoio/banco";

const disponivel = await bancoDisponivel();
afterAll(async () => {
  await pool.end();
});

describe("idDaUrl (RF16)", () => {
  it.each([["1", 1], ["42", 42], ["999999999", 999999999]])("'%s' → %i", (s, n) => {
    expect(idDaUrl(s)).toBe(n);
  });
  it.each(["abc", "0", "-1", "1.5", "1e3", "", " 1", "9999999999", "1;drop"])("'%s' → null", (s) => {
    expect(idDaUrl(s)).toBeNull();
  });
});

describe.skipIf(!disponivel)("Tela 2 — ficha (integração)", () => {
  it("RF16: id inexistente → null", async () => {
    expect(await buscarFicha(999999)).toBeNull();
  });

  it("RF11: traz todos os campos do colaborador", async () => {
    const f = (await buscarFicha(500))!;
    const camposEsperados = [
      "matricula", "nome_completo", "nome_social", "cpf", "data_nascimento", "genero", "escolaridade", "pcd",
      "email_corporativo", "telefone", "departamento", "cargo", "nivel", "unidade", "cidade", "uf", "gestor_id",
      "tipo_contrato", "regime_trabalho", "jornada_semanal_horas", "salario", "data_admissao",
      "data_desligamento", "motivo_desligamento", "status",
    ];
    for (const campo of camposEsperados) expect(f.colaborador).toHaveProperty(campo);
  });

  it("RF14: topo da hierarquia (CEO) não tem gestor e tem subordinados", async () => {
    const [{ id }] = await consultar<{ id: number }>("SELECT id FROM colaboradores WHERE gestor_id IS NULL");
    const f = (await buscarFicha(id))!;
    expect(f.colaborador.gestor_id).toBeNull();
    expect(f.colaborador.gestor_nome).toBeNull();
    expect(f.subordinados.length).toBeGreaterThan(0);
  });

  it("RF14: gestor e subordinados conferem com a tabela (amostra de coordenadores)", async () => {
    const coords = await consultar<{ id: number; gestor_id: number }>(
      `SELECT c.id, c.gestor_id FROM colaboradores c JOIN cargos k ON k.id = c.cargo_id
       WHERE k.nivel = 'Coordenador' ORDER BY c.id LIMIT 5`);
    for (const { id, gestor_id } of coords) {
      const f = (await buscarFicha(id))!;
      expect(f.colaborador.gestor_id).toBe(gestor_id);
      const esperados = await consultar<{ id: number }>(
        "SELECT id FROM colaboradores WHERE gestor_id = $1 AND status <> 'Desligado' ORDER BY id", [id]);
      expect(f.subordinados.map((s) => s.id).sort((a, b) => a - b)).toEqual(esperados.map((e) => e.id));
      const [{ n }] = await consultar<{ n: number }>(
        "SELECT count(*) AS n FROM colaboradores WHERE gestor_id = $1 AND status = 'Desligado'", [id]);
      expect(f.exSubordinadosDesligados).toBe(n);
    }
  });

  it("RF15: movimentações da mais recente para a mais antiga; a mais antiga é Admissão", async () => {
    const ids = await consultar<{ id: number }>("SELECT id FROM colaboradores ORDER BY id LIMIT 60");
    for (const { id } of ids) {
      const { movimentacoes: m, colaborador: c } = (await buscarFicha(id))!;
      const datas = m.map((x) => x.data);
      expect(datas).toEqual([...datas].sort().reverse());
      expect(m.at(-1)!.tipo).toBe("Admissão");
      expect(m.at(-1)!.data).toBe(c.data_admissao);
    }
  });

  it("RF15: desligado tem Desligamento como movimentação mais recente, na data de desligamento", async () => {
    const ids = await consultar<{ id: number }>("SELECT id FROM colaboradores WHERE status = 'Desligado' ORDER BY id LIMIT 30");
    expect(ids.length).toBeGreaterThan(0);
    for (const { id } of ids) {
      const { movimentacoes: m, colaborador: c } = (await buscarFicha(id))!;
      expect(m[0].tipo).toBe("Desligamento");
      expect(m[0].data).toBe(c.data_desligamento);
    }
  });

  it("datas chegam como 'AAAA-MM-DD' e salário como número", async () => {
    const { colaborador: c } = (await buscarFicha(1))!;
    expect(c.data_admissao).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(typeof c.salario).toBe("number");
  });
});
