import React from 'react';
import { ConfirmActionModal } from '../ui/ConfirmActionModal';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  children: React.ReactNode;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  children,
}) => {
  return (
    <ConfirmActionModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      variant="danger"
      zIndexClass="z-[100]"
      maxWidthClass="max-w-lg"
      contextLabel="Pengaturan Kelas"
      title={title}
      confirmLabel="Konfirmasi & Lanjutkan"
    >
      {children}
    </ConfirmActionModal>
  );
};
