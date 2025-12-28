
import React, { useState } from 'react';
import { apiService } from '../services/apiService';
import { User } from '../types';
import { ArrowRight, Lock, Mail, User as UserIcon, Dumbbell } from 'lucide-react';

interface AuthProps {
  onLogin: (user: User, token: string) => void;
}

const Auth: React.FC<AuthProps> = ({ onLogin }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    splitType: 4 // Default 4-day split
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isLogin) {
        const res = await apiService.login({
          email: formData.email,
          password: formData.password
        });
        if (res.success) onLogin(res.user, res.token);
      } else {
        const res = await apiService.signup(formData);
        if (res.success) onLogin(res.user, res.token);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;

    setFormData({
      ...formData,
      [name]: name === 'splitType' ? parseInt(value, 10) : value
    });
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-6 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center p-3 bg-white rounded-[20px] shadow-sm mb-6">
            <Dumbbell className="w-8 h-8 text-slate-500" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#1C1C1E]">
            {isLogin ? 'Welcome Back' : 'Get Started'}
          </h1>
          <p className="mt-2 text-slate-500">
            {isLogin ? 'Sign in to your training plan' : 'Create your science-based split'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="bg-white rounded-[24px] shadow-sm overflow-hidden divide-y divide-gray-100">
            {!isLogin && (
              <>
                <div className="flex px-4 py-4 items-center">
                  <UserIcon className="w-5 h-5 text-slate-400 mr-3" />
                  <input
                    type="text"
                    name="firstName"
                    placeholder="First Name"
                    className="flex-1 bg-transparent text-[17px]"
                    required
                    onChange={handleChange}
                  />
                </div>
                <div className="flex px-4 py-4 items-center">
                  <UserIcon className="w-5 h-5 text-slate-400 mr-3" />
                  <input
                    type="text"
                    name="lastName"
                    placeholder="Last Name"
                    className="flex-1 bg-transparent text-[17px]"
                    required
                    onChange={handleChange}
                  />
                </div>
              </>
            )}
            <div className="flex px-4 py-4 items-center">
              <Mail className="w-5 h-5 text-slate-400 mr-3" />
              <input
                type="email"
                name="email"
                placeholder="Email"
                className="flex-1 bg-transparent text-[17px]"
                required
                onChange={handleChange}
              />
            </div>
            <div className="flex px-4 py-4 items-center">
              <Lock className="w-5 h-5 text-slate-400 mr-3" />
              <input
                type="password"
                name="password"
                placeholder="Password"
                className="flex-1 bg-transparent text-[17px]"
                required
                onChange={handleChange}
              />
            </div>
            {!isLogin && (
              <div className="flex px-4 py-4 items-center">
                <Dumbbell className="w-5 h-5 text-slate-400 mr-3" />
                <select
                  name="splitType"
                  className="flex-1 bg-transparent text-[17px] appearance-none focus:outline-none"
                  onChange={handleChange}
                >
                  <option value={3}>3-Day Full Body</option>
                  <option value={4}>4-Day Push/Pull/Legs/Upper</option>
                  <option value={5}>5-Day Body Part Split</option>
                </select>
              </div>
            )}
          </div>

          {error && <p className="text-red-500 text-sm text-center px-4">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#1C1C1E] text-white rounded-[24px] py-4 font-semibold text-[17px] shadow-lg flex items-center justify-center transition-all active:scale-95 disabled:opacity-50"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              <>
                {isLogin ? 'Sign In' : 'Create Account'}
                <ArrowRight className="ml-2 w-5 h-5" />
              </>
            )}
          </button>
        </form>

        <div className="mt-8 text-center">
          <button
            onClick={() => setIsLogin(!isLogin)}
            className="text-slate-500 font-medium text-[15px] hover:text-[#1C1C1E] transition-colors"
          >
            {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Auth;
