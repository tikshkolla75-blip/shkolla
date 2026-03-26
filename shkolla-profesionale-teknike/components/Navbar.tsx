
import React, { useState, useEffect } from 'react';
import { ViewType } from '../App';

interface NavbarProps {
  currentView: ViewType;
  setView: (view: ViewType) => void;
}

const Navbar: React.FC<NavbarProps> = ({ currentView, setView }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks: { name: string; view: ViewType }[] = [
    { name: 'Kreu', view: 'home' },
    { name: 'Pse Profesionale?', view: 'why' },
    { name: 'Rreth Nesh', view: 'about' },
    { name: 'Programet', view: 'programs' },
    { name: 'Orari', view: 'schedule' },
    { name: 'Kontakt', view: 'contact' },
  ];

  const handleNavClick = (view: ViewType) => {
    setView(view);
    setIsOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <nav className={`fixed top-0 left-0 right-0 z-[60] transition-all duration-300 ${scrolled ? 'bg-black/95 backdrop-blur-md py-5 shadow-2xl border-b border-zinc-900' : 'bg-transparent py-9'} pt-safe`}>
      <div className="container mx-auto px-6 flex justify-between items-center">
        <div 
          className="flex items-center gap-3 cursor-pointer group mt-2 md:mt-3" 
          onClick={() => handleNavClick('home')}
        >
          <div className="w-10 h-10 md:w-12 md:h-12 bg-white rounded-full flex items-center justify-center shadow-lg shadow-red-600/20 group-hover:scale-110 transition-all border-2 border-white/10 overflow-hidden">
            <img 
              src="https://shptk.edu.al/wp-content/uploads/2021/05/logo-shptk.png" 
              alt="Logo Shpt Korçë" 
              className="w-full h-full object-contain p-1"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="block">
            <h1 className="text-white font-bold text-sm md:text-lg leading-tight uppercase tracking-tight">Shpt Korçë</h1>
            <p className="text-red-600 text-[8px] md:text-[10px] font-bold uppercase tracking-widest hidden sm:block">Profesionistët e Rinj</p>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-2">
          {navLinks.map((link) => (
            <button 
              key={link.name} 
              onClick={() => handleNavClick(link.view)}
              className={`font-bold transition-all text-[11px] uppercase tracking-widest px-4 py-2 rounded-xl ${
                currentView === link.view 
                ? 'bg-red-600 text-white shadow-xl shadow-red-600/20' 
                : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {link.name}
            </button>
          ))}
        </div>

        <button 
          className="md:hidden text-red-600 text-xl p-2.5 bg-zinc-900/50 rounded-lg active:scale-90 transition-transform"
          onClick={() => setIsOpen(!isOpen)}
        >
          <i className={`fas ${isOpen ? 'fa-times' : 'fa-bars'}`}></i>
        </button>
      </div>

      <div className={`md:hidden absolute top-full left-0 right-0 bg-black border-b border-zinc-900 transition-all duration-300 overflow-hidden ${isOpen ? 'max-h-[500px] opacity-100 shadow-2xl' : 'max-h-0 opacity-0'}`}>
        <div className="flex flex-col p-6 gap-2">
          {navLinks.map((link) => (
            <button 
              key={link.name} 
              onClick={() => handleNavClick(link.view)}
              className={`text-left font-black text-sm py-4 px-6 rounded-2xl transition-all uppercase tracking-widest ${currentView === link.view ? 'bg-red-600 text-white' : 'text-zinc-300 hover:bg-zinc-900'}`}
            >
              {link.name}
            </button>
          ))}
        </div>
      </div>
      
      <style dangerouslySetInnerHTML={{ __html: `
        .pt-safe {
          padding-top: env(safe-area-inset-top);
        }
      `}} />
    </nav>
  );
};

export default Navbar;
