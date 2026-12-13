import axios from 'axios';

const getApiEndpoint = (path: string) => {
  const baseUrl = import.meta.env.VITE_API_BASE_URL ?? (import.meta.env.PROD ? '' : 'http://localhost:3000');

  return `${baseUrl}/api/${path}`;
};

function requestErrorMessage(error: unknown, fallback: string) {
  if (!axios.isAxiosError(error)) return fallback;
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return '응답 시간이 길어지고 있습니다. 잠시 후 다시 시도해 주세요.';
  }
  if (!error.response) return '인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
  const message = error.response.data?.message;
  return typeof message === 'string' && /[가-힣]/.test(message) ? message : fallback;
}

export { getApiEndpoint, requestErrorMessage };
