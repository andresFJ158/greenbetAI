"use client";
import React, { useState, useEffect } from 'react';
import { Users, UserPlus, Shield, Power, Trash2, Search, X, Check } from 'lucide-react';

export default function UserManagement() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newUser, setNewUser] = useState({
    username: '',
    password: '',
    full_name: '',
    role: 'user',
    is_active: true
  });
  const [message, setMessage] = useState({ type: '', text: '' });

  const fetchUsers = async () => {
    const token = localStorage.getItem('token');
    const res = await fetch('http://localhost:8000/api/admin/users', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) {
      const data = await res.json();
      setUsers(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    const res = await fetch('http://localhost:8000/api/admin/users', {
      method: 'POST',
      headers: { 
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(newUser)
    });

    if (res.ok) {
      setMessage({ type: 'success', text: 'Usuario creado exitosamente' });
      setShowModal(false);
      setNewUser({ username: '', password: '', full_name: '', role: 'user', is_active: true });
      fetchUsers();
    } else {
      const data = await res.json();
      const errorMsg = typeof data.detail === 'string' ? data.detail : (Array.isArray(data.detail) ? data.detail[0]?.msg : JSON.stringify(data.detail));
      setMessage({ type: 'error', text: errorMsg || 'Error al crear usuario' });
    }
  };

  const toggleStatus = async (userId: number) => {
    const token = localStorage.getItem('token');
    const res = await fetch(`http://localhost:8000/api/admin/users/${userId}/status`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) {
      fetchUsers();
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-black text-white flex items-center gap-4">
            <Users className="w-10 h-10 text-emerald-400" /> Usuarios
          </h1>
          <p className="text-slate-400 mt-2 font-medium">Administra las cuentas de acceso y sus permisos.</p>
        </div>
        <button 
          onClick={() => setShowModal(true)}
          className="bg-emerald-500 hover:bg-emerald-400 text-white px-6 py-4 rounded-2xl font-black flex items-center gap-3 transition-all shadow-xl shadow-emerald-900/20 active:scale-95"
        >
          <UserPlus className="w-5 h-5" /> Nuevo Usuario
        </button>
      </div>

      {message.text && (
        <div className={`p-4 rounded-2xl border flex items-center gap-3 font-bold text-sm ${message.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
          {message.type === 'success' ? <Check className="w-5 h-5" /> : <X className="w-5 h-5" />}
          {message.text}
        </div>
      )}

      {/* Users Table */}
      <div className="bg-[#1e293b] rounded-3xl border border-slate-700 overflow-hidden shadow-2xl">
        <div className="p-6 border-b border-slate-700 bg-[#0f172a]/30 flex justify-between items-center">
           <div className="relative w-full max-w-md">
             <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
             <input 
                type="text" 
                placeholder="Buscar usuario por nombre o username..." 
                className="w-full bg-[#0f172a] border border-slate-700 rounded-xl py-3 pl-12 pr-4 text-white font-semibold focus:outline-none focus:border-emerald-500 transition-colors"
             />
           </div>
           <div className="flex gap-4">
              <span className="text-xs font-black text-slate-500 uppercase tracking-widest bg-slate-800 px-3 py-1 rounded-full border border-slate-700">{users.length} Total</span>
           </div>
        </div>

        <table className="w-full text-left">
          <thead className="bg-[#0f172a]/50 text-slate-500 uppercase text-[10px] font-black tracking-[0.2em]">
            <tr>
              <th className="px-8 py-5">Usuario</th>
              <th className="px-8 py-5">Nombre Completo</th>
              <th className="px-8 py-5">Rol</th>
              <th className="px-8 py-5">Estado</th>
              <th className="px-8 py-5 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/50">
            {loading ? (
              <tr>
                <td colSpan={5} className="p-20 text-center text-slate-500 font-bold uppercase tracking-widest text-sm">Cargando usuarios...</td>
              </tr>
            ) : users.map((user) => (
              <tr key={user.id} className="hover:bg-slate-800/30 transition-colors group">
                <td className="px-8 py-6 font-bold text-white">{user.username}</td>
                <td className="px-8 py-6 text-slate-300 font-medium">{user.full_name || 'Sin nombre'}</td>
                <td className="px-8 py-6">
                  <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase border ${user.role === 'admin' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' : 'bg-slate-700 text-slate-400 border-slate-600'}`}>
                    {user.role}
                  </span>
                </td>
                <td className="px-8 py-6">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${user.is_active ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-slate-600'}`}></div>
                    <span className={`text-xs font-bold ${user.is_active ? 'text-emerald-400' : 'text-slate-500'}`}>
                      {user.is_active ? 'Activo' : 'Inactivo'}
                    </span>
                  </div>
                </td>
                <td className="px-8 py-6 text-right">
                  <div className="flex justify-end gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => toggleStatus(user.id)}
                      className={`p-2 rounded-lg transition-colors ${user.is_active ? 'text-amber-400 hover:bg-amber-400/10' : 'text-emerald-400 hover:bg-emerald-400/10'}`}
                      title={user.is_active ? 'Desactivar' : 'Activar'}
                    >
                      <Power className="w-5 h-5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create User Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1120]/80 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="max-w-lg w-full bg-[#1e293b] rounded-3xl border border-slate-700 shadow-[0_0_50px_rgba(0,0,0,0.5)] overflow-hidden">
            <div className="p-8 border-b border-slate-700 flex justify-between items-center bg-[#0f172a]/30">
               <h3 className="text-2xl font-black text-white flex items-center gap-3">
                  <UserPlus className="text-emerald-400 w-7 h-7" /> Nuevo Usuario
               </h3>
               <button onClick={() => setShowModal(false)} className="p-2 hover:bg-slate-700 rounded-xl transition-colors text-slate-400">
                  <X className="w-6 h-6" />
               </button>
            </div>
            
            <form onSubmit={handleCreateUser} className="p-8 space-y-6">
               <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Usuario</label>
                    <input 
                      type="text" 
                      required
                      value={newUser.username}
                      onChange={(e) => setNewUser({...newUser, username: e.target.value})}
                      className="w-full bg-[#0f172a] border border-slate-700 rounded-xl py-3 px-4 text-white font-semibold focus:outline-none focus:border-emerald-500 transition-colors"
                      placeholder="ej: andres99"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Contraseña</label>
                    <input 
                      type="password" 
                      required
                      value={newUser.password}
                      onChange={(e) => setNewUser({...newUser, password: e.target.value})}
                      className="w-full bg-[#0f172a] border border-slate-700 rounded-xl py-3 px-4 text-white font-semibold focus:outline-none focus:border-emerald-500 transition-colors"
                      placeholder="Min. 6 caracteres"
                    />
                  </div>
               </div>

               <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Nombre Completo</label>
                  <input 
                    type="text" 
                    value={newUser.full_name}
                    onChange={(e) => setNewUser({...newUser, full_name: e.target.value})}
                    className="w-full bg-[#0f172a] border border-slate-700 rounded-xl py-3 px-4 text-white font-semibold focus:outline-none focus:border-emerald-500 transition-colors"
                    placeholder="ej: Andrés Fernández"
                  />
               </div>

               <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Rol de Acceso</label>
                  <select 
                    value={newUser.role}
                    onChange={(e) => setNewUser({...newUser, role: e.target.value})}
                    className="w-full bg-[#0f172a] border border-slate-700 rounded-xl py-3 px-4 text-white font-semibold focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
                  >
                    <option value="user">Usuario Estándar</option>
                    <option value="admin">Administrador</option>
                  </select>
               </div>

               <button 
                  type="submit"
                  className="w-full bg-emerald-500 hover:bg-emerald-400 text-white font-black py-4 rounded-2xl shadow-xl shadow-emerald-900/30 transition-all active:scale-95 mt-4"
               >
                  Crear Usuario Ahora
               </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
