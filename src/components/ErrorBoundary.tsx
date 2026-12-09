import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Đã xảy ra lỗi ngoài ý muốn.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('SakuraGym ErrorBoundary caught:', error, info);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-6 flex flex-col items-center text-center gap-4">
            <span className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary">
              <span className="material-symbols-outlined text-2xl">pets</span>
            </span>
            <h1 className="font-headline text-headline-md">Mochi gặp chút trục trặc</h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Ứng dụng vừa gặp sự cố nhỏ khi xử lý dữ liệu. Bạn nhấn thử lại để tiếp tục buổi tập nhé.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-6 py-3 font-label text-label-lg transition-colors hover:bg-light-primary-container"
            >
              Thử lại ngay
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
