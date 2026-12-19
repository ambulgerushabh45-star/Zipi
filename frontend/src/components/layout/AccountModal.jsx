import AuthModal from '@/components/auth/AuthModal';

export default function AccountModal({ open, onClose, initialScreen = 'signin' }) {
  return <AuthModal open={open} onClose={onClose} initialScreen={initialScreen} />;
}
