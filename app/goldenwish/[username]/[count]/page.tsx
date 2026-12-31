import ClientPage from './ClientPage';

export function generateStaticParams() {
  return [{ username: '_', count: '_' }];
}

export default function Page() {
  return <ClientPage />;
}
