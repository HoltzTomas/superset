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

// Regression tests for issue #13 / apache/superset#36189
// Percentage formatting must be preserved for very small non-zero values
// when `d3SmallNumberFormat` is unset (undefined / null / empty / whitespace).
test.each([
  ['undefined', undefined],
  ['null', null],
  ['empty string', ''],
  ['whitespace-only string', '   '],
])(
  'formatColumnValue keeps the column percentage format (.8%) for very small ' +
    'non-zero values when d3SmallNumberFormat is %s',
  (_label, smallNumberFormat) => {
    const column: DataColumnMeta = {
      key: 'pct',
      label: 'Percent',
      dataType: GenericDataType.Numeric,
      formatter: getNumberFormatter('.8%'),
      isNumeric: true,
      config: {
        d3SmallNumberFormat: smallNumberFormat as string | undefined,
      },
    };

    const [, result] = formatColumnValue(column, -0.00001229);
    expect(result).toBe('-0.00122900%');
  },
);

test.each([
  ['.8%', -0.00001229, '-0.00122900%'],
  ['.4%', -0.00001229, '-0.0012%'],
  ['.2%', -0.00001229, '0.00%'],
  ['.8%', 0.00001229, '0.00122900%'],
  ['.8%', 0, '0.00000000%'],
])(
  'formatColumnValue applies %s percentage format to value %s ' +
    '(d3SmallNumberFormat unset by default)',
  (d3Format, value, expected) => {
    const column: DataColumnMeta = {
      key: 'pct',
      label: 'Percent',
      dataType: GenericDataType.Numeric,
      formatter: getNumberFormatter(d3Format),
      isNumeric: true,
      // No config -> d3SmallNumberFormat is implicitly undefined
    };

    const [, result] = formatColumnValue(column, value);
    expect(result).toBe(expected);
  },
);

test('formatColumnValue still applies a non-empty d3SmallNumberFormat for small values', () => {
  const column: DataColumnMeta = {
    key: 'pct',
    label: 'Percent',
    dataType: GenericDataType.Numeric,
    formatter: getNumberFormatter('.8%'),
    isNumeric: true,
    config: {
      d3SmallNumberFormat: '.4%',
    },
  };

  // |value| < 1 so the small-number formatter is used and overrides the
  // column-level percentage format.
  const [, result] = formatColumnValue(column, -0.00001229);
  expect(result).toBe('-0.0012%');
});

test('formatColumnValue uses the column percentage format for values with |value| >= 1', () => {
  const column: DataColumnMeta = {
    key: 'pct',
    label: 'Percent',
    dataType: GenericDataType.Numeric,
    formatter: getNumberFormatter('.2%'),
    isNumeric: true,
    config: {
      // Even with a small-number override configured, |value| >= 1 should
      // always use the main column formatter.
      d3SmallNumberFormat: '.8%',
    },
  };

  const [, result] = formatColumnValue(column, 1.5);
  expect(result).toBe('150.00%');
});
