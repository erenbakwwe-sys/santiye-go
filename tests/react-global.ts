/** tsx klasik JSX dönüşümü kullanır; JSX içeren modüllerden önce yüklenmelidir. */
import * as React from 'react';
(globalThis as { React?: unknown }).React = React;
