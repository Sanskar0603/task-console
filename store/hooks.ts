import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux';
import type { AppDispatch, RootState } from './index';

/**
 * Pre-typed versions of the plain `useDispatch`/`useSelector` hooks so
 * feature code never needs to import `RootState`/`AppDispatch` directly.
 */
export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
