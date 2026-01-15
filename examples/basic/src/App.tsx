import { useState } from 'react';
import { Button } from './components/Button';
import { Card } from './components/Card';

/**
 * Basic example application demonstrating Souple wrapper.
 */
function App() {
  const [count, setCount] = useState(0);

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Souple Demo</h1>
        <p className="mt-2 text-gray-600">Click elements while running souple to edit them</p>
      </header>

      <main className="max-w-4xl mx-auto space-y-8">
        <section data-section="counter" aria-label="Counter Section">
          <Card title="Counter Example" data-testid="counter-card">
            <div className="flex items-center gap-4">
              <Button onClick={() => setCount((c) => c - 1)} data-testid="decrement-btn">
                -
              </Button>
              <span className="text-2xl font-bold" data-testid="count-display">
                {count}
              </span>
              <Button onClick={() => setCount((c) => c + 1)} data-testid="increment-btn">
                +
              </Button>
            </div>
          </Card>
        </section>

        <section data-section="actions" aria-label="Actions Section">
          <Card title="Action Buttons" data-testid="actions-card">
            <div className="flex gap-4 flex-wrap">
              <Button variant="primary" data-testid="primary-action">
                Primary Action
              </Button>
              <Button variant="secondary" data-testid="secondary-action">
                Secondary Action
              </Button>
              <Button variant="outline" data-testid="outline-action">
                Outline Action
              </Button>
            </div>
          </Card>
        </section>

        <section data-section="info" aria-label="Information Section">
          <Card title="Information" data-testid="info-card">
            <p className="text-gray-700">
              This is a basic example showing how Souple can be used to edit React components
              visually. The wrapper injects a client script that allows you to select elements and
              describe changes in natural language.
            </p>
          </Card>
        </section>
      </main>

      <footer className="mt-16 text-center text-gray-500 text-sm">Souple Wrapper v0.1.0</footer>
    </div>
  );
}

export default App;
