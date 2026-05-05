/**
 * Licensed to the Apache Software Foundation (ASF) under one
 * or more contributor license agreements.  See the NOTICE file
 * distributed with this work for additional information
 * regarding copyright ownership.  The ASF licenses this file
 * to you under the Apache License, Version 2.0 (the
 * "License"); you may not use this file except in compliance
 * with the License.  You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */
import { CurrencyFormatter, getNumberFormatter } from '@superset-ui/core';
import { GenericDataType } from '@apache-superset/core/common';
import { formatColumnValue } from '../../src/utils/formatValue';
import { DataColumnMeta } from '../../src/types';

test('formatColumnValue with CurrencyFormatter AUTO mode uses row context', () => {
  const formatter = new CurrencyFormatter({
    d3Format: ',.2f',
    currency: { symbol: 'AUTO', symbolPosition: 'prefix' },
  });

  const column: DataColumnMeta = {
    key: 'revenue',
    label: 'Revenue',
    dataType: GenericDataType.Numeric,
    formatter,
    isNumeric: true,
    currencyCodeColumn: 'currency_code',
  };

  const rowData = { revenue: 1000, currency_code: 'EUR' };
  const [isHtml, result] = formatColumnValue(column, 1000, rowData);

  expect(isHtml).toBe(false);
  expect(result).toContain('€');
  expect(result).toContain('1,000.00');
});

test('formatColumnValue with CurrencyFormatter AUTO mode returns neutral format without row context', () => {
  const formatter = new CurrencyFormatter({
    d3Format: ',.2f',
    currency: { symbol: 'AUTO', symbolPosition: 'prefix' },
  });

  const column: DataColumnMeta = {
    key: 'revenue',
    label: 'Revenue',
    dataType: GenericDataType.Numeric,
    formatter,
    isNumeric: true,
    currencyCodeColumn: 'currency_code',
  };

  // No row data provided
  const [isHtml, result] = formatColumnValue(column, 1000);

  expect(isHtml).toBe(false);
  expect(result).toBe('1,000.00');
  expect(result).not.toContain('$');
  expect(result).not.toContain('€');
});

test('formatColumnValue with static CurrencyFormatter ignores row context', () => {
  const formatter = new CurrencyFormatter({
    d3Format: ',.2f',
    currency: { symbol: 'USD', symbolPosition: 'prefix' },
  });

  const column: DataColumnMeta = {
    key: 'revenue',
    label: 'Revenue',
    dataType: GenericDataType.Numeric,
    formatter,
    isNumeric: true,
  };

  // Row has EUR but static mode should show $
  const rowData = { revenue: 1000, currency_code: 'EUR' };
  const [isHtml, result] = formatColumnValue(column, 1000, rowData);

  expect(isHtml).toBe(false);
  expect(result).toContain('$');
  expect(result).not.toContain('€');
});

test('formatColumnValue with AUTO mode normalizes currency codes', () => {
  const formatter = new CurrencyFormatter({
    d3Format: ',.2f',
    currency: { symbol: 'AUTO', symbolPosition: 'prefix' },
  });

  const column: DataColumnMeta = {
    key: 'revenue',
    label: 'Revenue',
    dataType: GenericDataType.Numeric,
    formatter,
    isNumeric: true,
    currencyCodeColumn: 'currency_code',
  };

  // Test lowercase currency code
  const rowData1 = { revenue: 500, currency_code: 'usd' };
  const [, result1] = formatColumnValue(column, 500, rowData1);
  expect(result1).toContain('$');

  // Test uppercase currency code (GBP -> £)
  const rowData2 = { revenue: 750, currency_code: 'GBP' };
  const [, result2] = formatColumnValue(column, 750, rowData2);
  expect(result2).toContain('£');
});

test('formatColumnValue handles null values', () => {
  const column: DataColumnMeta = {
    key: 'revenue',
    label: 'Revenue',
    dataType: GenericDataType.Numeric,
    formatter: getNumberFormatter(',.2f'),
    isNumeric: true,
  };

  const [, nullResult] = formatColumnValue(column, null);
  expect(nullResult).toBe('N/A');
});

test('formatColumnValue with small number format and currency', () => {
  const formatter = new CurrencyFormatter({
    d3Format: ',.2f',
    currency: { symbol: 'EUR', symbolPosition: 'prefix' },
  });

  const column: DataColumnMeta = {
    key: 'revenue',
    label: 'Revenue',
    dataType: GenericDataType.Numeric,
    formatter,
    isNumeric: true,
    config: {
      d3SmallNumberFormat: ',.4f',
      currencyFormat: { symbol: 'EUR', symbolPosition: 'prefix' },
    },
  };

  // Small number should use small number format
  const [, result] = formatColumnValue(column, 0.5);
  expect(result).toContain('€');
  expect(result).toContain('0.5000');
});

// Regression tests for https://github.com/HoltzTomas/superset/issues/16
// (mirrors apache/superset#36189): Table percentage formatting must continue
// to work for very small non-zero values when `d3SmallNumberFormat` is unset.
// Column configs are JSON-serialized in the database, so a missing
// `d3SmallNumberFormat` may come back as `null` (not `undefined`); cleared
// Select controls can also produce empty / whitespace strings.

test('formatColumnValue applies .8% percentage format to very small non-zero value (-0.00001229)', () => {
  const column: DataColumnMeta = {
    key: 'pct',
    label: 'Percent',
    dataType: GenericDataType.Numeric,
    formatter: getNumberFormatter('.8%'),
    isNumeric: true,
  };

  const [isHtml, result] = formatColumnValue(column, -0.00001229);

  expect(isHtml).toBe(false);
  // d3 .8% expands -0.00001229 -> -0.001229% with 8 decimal places of percent
  expect(result).toBe('-0.00122900%');
  expect(result).not.toBe('-0.00001229');
});

test.each([
  ['.8%', -0.00001229, '-0.00122900%'],
  ['.4%', -0.00001229, '-0.0012%'],
  // d3 rounds -0.001229% down to 0.00 at 2 decimal places, but the format is
  // still applied (the bug returned the raw "-0.00001229" string instead).
  ['.2%', -0.00001229, '0.00%'],
  ['.8%', 0.00001229, '0.00122900%'],
])(
  'formatColumnValue applies %s to small value %s -> %s',
  (formatString, value, expected) => {
    const column: DataColumnMeta = {
      key: 'pct',
      label: 'Percent',
      dataType: GenericDataType.Numeric,
      formatter: getNumberFormatter(formatString),
      isNumeric: true,
    };

    const [, result] = formatColumnValue(column, value);
    expect(result).toBe(expected);
  },
);

test('formatColumnValue applies percentage format when d3SmallNumberFormat is null (JSON-deserialized)', () => {
  const column: DataColumnMeta = {
    key: 'pct',
    label: 'Percent',
    dataType: GenericDataType.Numeric,
    formatter: getNumberFormatter('.8%'),
    isNumeric: true,
    // Simulates what comes back after JSON.parse(JSON.stringify(config)) on
    // a column config whose `d3SmallNumberFormat` was never set.
    config: { d3SmallNumberFormat: null as unknown as string },
  };

  const [, result] = formatColumnValue(column, -0.00001229);
  expect(result).toBe('-0.00122900%');
});

test('formatColumnValue applies percentage format when d3SmallNumberFormat is empty string', () => {
  const column: DataColumnMeta = {
    key: 'pct',
    label: 'Percent',
    dataType: GenericDataType.Numeric,
    formatter: getNumberFormatter('.8%'),
    isNumeric: true,
    config: { d3SmallNumberFormat: '' },
  };

  const [, result] = formatColumnValue(column, -0.00001229);
  expect(result).toBe('-0.00122900%');
});

test('formatColumnValue applies percentage format when d3SmallNumberFormat is whitespace-only', () => {
  const column: DataColumnMeta = {
    key: 'pct',
    label: 'Percent',
    dataType: GenericDataType.Numeric,
    formatter: getNumberFormatter('.8%'),
    isNumeric: true,
    config: { d3SmallNumberFormat: '   ' },
  };

  const [, result] = formatColumnValue(column, -0.00001229);
  expect(result).toBe('-0.00122900%');
});

test('formatColumnValue still honors a valid d3SmallNumberFormat override', () => {
  const column: DataColumnMeta = {
    key: 'pct',
    label: 'Percent',
    dataType: GenericDataType.Numeric,
    formatter: getNumberFormatter('.8%'),
    isNumeric: true,
    config: { d3SmallNumberFormat: '.4%' },
  };

  // |value| < 1 triggers the small-number override
  const [, smallResult] = formatColumnValue(column, -0.00001229);
  expect(smallResult).toBe('-0.0012%');

  // |value| >= 1 keeps using the main formatter
  const [, largeResult] = formatColumnValue(column, 1.5);
  expect(largeResult).toBe('150.00000000%');
});
