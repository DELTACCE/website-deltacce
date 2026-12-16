// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';
import { TextDecoder, TextEncoder } from 'util';

// react-router v7 uses these at load time, and the jsdom that ships with Create
// React App's Jest 27 does not provide them. Without this, any test that
// imports the router fails with "TextEncoder is not defined".
Object.assign(global, { TextEncoder, TextDecoder });
