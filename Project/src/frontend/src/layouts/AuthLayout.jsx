import { Outlet, Link } from 'react-router-dom';
import { Ticket } from 'lucide-react';

export default function AuthLayout() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 relative overflow-hidden">
      
      {/* Animated background glow */}
      <div className="absolute w-[500px] h-[500px] rounded-full bg-primary-container/20 blur-[120px] top-[-10%] right-[-5%] pointer-events-none animate-pulse-slow" />
      <div className="absolute w-[400px] h-[400px] rounded-full bg-secondary-container/10 blur-[100px] bottom-[-5%] left-[-5%] pointer-events-none animate-pulse-slow" style={{ animationDelay: '2s' }} />
      
      <div className="absolute top-6 left-6 z-20">
        <Link to="/" className="flex items-center gap-2 group">
          <div className="w-10 h-10 rounded-xl bg-surface border border-outline-variant flex items-center justify-center group-hover:border-primary-container transition-colors shadow-lg">
            <Ticket size={20} className="text-primary-fixed-dim" />
          </div>
          <span className="font-sora font-bold text-xl text-on-surface">TicketBox</span>
        </Link>
      </div>

      <div className="z-10 w-full max-w-md">
        <Outlet />
      </div>
    </div>
  );
}
