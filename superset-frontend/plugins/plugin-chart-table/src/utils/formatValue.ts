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
import {
  CurrencyFormatter,
  DataRecordValue,
  getNumberFormatter,
  isProbablyHTML,
  sanitizeHtml,
} from '@superset-ui/core';
import { GenericDataType } from '@apache-superset/core/common';
import { DataColumnMeta } from '../types';
import DateWithFormatter from './DateWithFormatter';

/**
 * Format text for cell value.
 */
function formatValue(
  formatter: DataColumnMeta['formatter'],
  value: DataRecordValue,
  rowData?: Record<string, DataRecordValue>,
  currencyColumn?: string,
): [boolean, string] {
  // render undefined as empty string
  if (value === undefined) {
    return [false, ''];
  }
  // render null as `N/A`
  if (
    value === null ||
    // null values in temporal columns are wrapped in a Date object, so make sure we
    // handle them here too
    (value instanceof DateWithFormatter && value.input === null)
  ) {
    return [false, 'N/A'];
  }
  if (formatter) {
    // If formatter is a CurrencyFormatter, pass row context for AUTO mode
    if (formatter instanceof CurrencyFormatter) {
      return [false, formatter(value as number, rowData, currencyColumn)];
    }
    return [false, formatter(value as number)];
  }
  if (typeof value === 'string') {
    return isProbablyHTML(value) ? [true, sanitizeHtml(value)] : [false, value];
  }
  return [false, value.toString()];
}

export function formatColumnValue(
  column: DataColumnMeta,
  value: DataRecordValue,
  rowData?: Record<string, DataRecordValue>,
) {
  const { dataType, formatter, config = {}, currencyCodeColumn } = column;
  const isNumber = dataType === GenericDataType.Numeric;
  // `d3SmallNumberFormat` is stored in persisted column config and may come
  // back as `undefined`, `null` (after JSON round-tripping) or an empty/
  // whitespace string (cleared Select control). All three indicate no small
  // number format was configured; in that case the column's primary
  // `formatter` must be reused so user-selected formats such as `.8%` keep
  // applying to small values like `-0.00001229`.
  const hasSmallNumberFormat =
    config.d3SmallNumberFormat != null &&
    config.d3SmallNumberFormat.trim() !== '';
  const smallNumberFormatter = !hasSmallNumberFormat
    ? formatter
    : config.currencyFormat
      ? new CurrencyFormatter({
          d3Format: config.d3SmallNumberFormat,
          currency: config.currencyFormat,
        })
      : getNumberFormatter(config.d3SmallNumberFormat);
  return formatValue(
    isNumber && typeof value === 'number' && Math.abs(value) < 1
      ? smallNumberFormatter
      : formatter,
    value,
    rowData,
    currencyCodeColumn,
  );
}
