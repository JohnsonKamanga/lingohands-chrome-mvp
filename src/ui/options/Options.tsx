import { createRoot } from 'react-dom/client';

const Options = () => {
  return <div>LingoHands Options</div>;
};

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<Options />);
}
