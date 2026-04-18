import { createRoot } from 'react-dom/client';

const Installer = () => {
  return <div>LingoHands Installer</div>;
};

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<Installer />);
}
