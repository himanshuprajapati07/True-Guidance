import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RegisterPage } from '../pages/RegisterPage';
import { AuthProvider } from '../context/AuthContext';

describe('RegisterPage Component', () => {
  it('renders registration form with required College ID input', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Start Your Journey/i)).toBeInTheDocument();
    expect(screen.getByText(/College ID Card Photo/i)).toBeInTheDocument();
  });

  it('shows error if ID Card file is missing when form text fields are filled', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <RegisterPage />
        </AuthProvider>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByPlaceholderText(/Aarav Joshi/i), { target: { value: 'Test User' } });
    fireEvent.change(screen.getByPlaceholderText(/name@gls.edu.in/i), { target: { value: 'test@gls.edu.in' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Computer Science & Engineering' } });
    fireEvent.change(screen.getByPlaceholderText(/Minimum 6 characters/i), { target: { value: 'password123' } });

    const submitBtn = screen.getByRole('button', { name: /Submit Registration/i });
    fireEvent.submit(submitBtn.closest('form'));

    expect(await screen.findByText(/College ID Card photo is mandatory/i)).toBeInTheDocument();
  });
});
