import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Route, Switch, Router as WouterRouter } from 'wouter';
import Home from './pages/home';
import Status from './pages/status';

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL?.replace(/\/$/, '') || ""}>
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/status" component={Status} />
          <Route>
            <div className="min-h-screen flex items-center justify-center bg-background text-foreground font-sans">
              404 - Not Found
            </div>
          </Route>
        </Switch>
      </WouterRouter>
    </QueryClientProvider>
  );
}

export default App;
