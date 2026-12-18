import Link from "next/link";

// RF16: id inexistente ou inválido.
export default function ColaboradorNaoEncontrado() {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
      <h1 className="text-xl font-semibold">Colaborador não encontrado</h1>
      <p className="mt-2 text-sm text-slate-600">O endereço não corresponde a nenhum colaborador cadastrado.</p>
      <Link href="/colaboradores" className="mt-4 inline-block text-sm text-slate-700 underline">
        Ir para a lista de colaboradores
      </Link>
    </div>
  );
}
