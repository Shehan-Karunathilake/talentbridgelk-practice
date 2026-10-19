function App() {
  return (
    <div className="min-h-screen bg-slate-900 text-white">
      {/* Navbar */}
      <header className="flex items-center justify-between p-4 px-8">
        <div className="text-xl font-bold">Talentbridge LK</div>
        <nav className="flex gap-6">
          <a href="#" className="hover:text-purple-300">Home</a>
          <a href="#" className="hover:text-purple-300">Jobs/Interns</a>
          <a href="#" className="hover:text-purple-300">About us</a>
        </nav>
        <button className="bg-white text-gray-900 px-5 py-2 rounded-full font-semibold">
          Sign in
        </button>
      </header>

      {/* Hero */}
      <section className="text-center py-24 px-4">
        <h1 className="text-4xl md:text-5xl font-bold mb-3">Meet Talentbridge LK</h1>
        <p className="opacity-80 mb-8">Search for better intern or job and learn to qualified</p>

        <div className="flex gap-3 max-w-xl mx-auto">
          <input
            type="text"
            placeholder="find any job or intern you want"
            className="flex-1 p-3 px-5 rounded-full bg-white/10 border border-white/30"
          />
          <button className="bg-white text-gray-900 px-6 rounded-full font-semibold">
            Search
          </button>
        </div>
      </section>
    </div>
  );
}

export default App;