import { createRoot } from 'react-dom/client';
import { Card, MunichCard } from 'ui-library';

createRoot(document.getElementById('root')!).render(
    <>
        <Card>Packed Card</Card>
        <MunichCard />
    </>
);
