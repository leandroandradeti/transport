import { AlertTriangle } from 'lucide-react';
import { PageHeader } from '../components/UI';

export default function ChamadosColaborador() {
  return (
    <section className="space-y-5">
      <PageHeader
        title="Meus chamados"
        subtitle="Acompanhe solicitações relacionadas ao transporte fretado."
      />
      <div
        role="status"
        className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
      >
        <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0" aria-hidden="true" />
        <p>
          A abertura e a consulta de chamados não estão disponíveis para este perfil.
          O sistema ainda não associa contas de usuário aos respectivos cadastros de
          colaboradores; sem esse vínculo, não é possível relacionar solicitações
          com segurança. Nenhum chamado foi enviado.
        </p>
      </div>
    </section>
  );
}
