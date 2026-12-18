import { pool } from "@/lib/db";

/** true se o banco do docker compose estiver acessível; os testes de integração são pulados caso contrário. */
export async function bancoDisponivel(): Promise<boolean> {
  try {
    await pool.query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}
