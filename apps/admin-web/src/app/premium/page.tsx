import { redirect } from 'next/navigation';

export default function PremiumPage() {
  // Redireciona para Licenças mantendo a rota legada disponível
  redirect('/licenses');
}