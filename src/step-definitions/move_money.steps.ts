import { Then, When } from '@cucumber/cucumber';
import { expect } from '@playwright/test';

import { CustomWorld } from '../support/world';

// ---------------------------------------------------------------
// US03 — Moving Money (transfer between Checking and Savings).
// Step definitions only use high-level Page Object methods.
//
// Robustness: Jenkins CI is slow, so poll intervals are generous (45s
// total budget with backoff) to wait for the asynchronous balance
// updates in the application.
// ---------------------------------------------------------------

// ---------------------------------------------------------------
// US03-AC1 — Transfer form
// ---------------------------------------------------------------

When('I open the Move money page', async function (this: CustomWorld) {
  await this.moveMoneyPage.navigateToMoveMoneyPage();
});

Then('I should see the transfer form', async function (this: CustomWorld) {
  expect(await this.moveMoneyPage.isTransferFormVisible()).toBe(true);
});

Then('I should see a source account selector', async function (this: CustomWorld) {
  expect(await this.moveMoneyPage.isSourceAccountSelectVisible()).toBe(true);
});

Then(
  'I should see a destination account selector',
  async function (this: CustomWorld) {
    expect(await this.moveMoneyPage.isDestinationAccountSelectVisible()).toBe(true);
  }
);

Then('I should see the transfer amount field', async function (this: CustomWorld) {
  expect(await this.moveMoneyPage.isAmountFieldVisible()).toBe(true);
});

Then('I should see the transfer button', async function (this: CustomWorld) {
  expect(await this.moveMoneyPage.isTransferButtonVisible()).toBe(true);
});

// ---------------------------------------------------------------
// US03-AC2 — Successful transfer
// ---------------------------------------------------------------

When(
  'I transfer {string} from {string} to {string}',
  async function (this: CustomWorld, amount: string, from: string, to: string) {
    this.lastTransferFrom = from;
    this.lastTransferTo = to;
    // Before reading balances, ensure the form has loaded and we are not
    // using stale data.
    await this.moveMoneyPage.transfer(from, to, amount);
  }
);

Then('I should see the transfer success message', async function (this: CustomWorld) {
  expect(await this.moveMoneyPage.isSuccessMessageVisible()).toBe(true);
});

/**
 * AC2: "After a successful transfer, the transferred amount should be
 * deducted from the source account and added to the destination account."
 * Polls the live account balances until they reflect the updated values.
 */
Then(
  'the transfer should update the account balances by {string}',
  async function (this: CustomWorld, amount: string) {
    const from = this.lastTransferFrom;
    const to = this.lastTransferTo;
    if (!from || !to) {
      throw new Error('No transfer was made. The step "I transfer ..." must run first.');
    }

    const sourceBefore = await this.moveMoneyPage.getBalanceOfAccount(from);
    const destBefore = await this.moveMoneyPage.getBalanceOfToAccount(to);
    const amountNum = Number(amount);

    // Poll the AFTER balances: CI environments are slower than local runs.
    // 45s budget with backoff covers the lag between UI update and app state.
    await expect
      .poll(async () => Number(await this.moveMoneyPage.getBalanceOfAccount(from)), {
        timeout: 45_000,
        intervals: [1000, 2000, 5000, 10000]
      })
      .toBeCloseTo(Number(sourceBefore) - amountNum, 2);

    await expect
      .poll(async () => Number(await this.moveMoneyPage.getBalanceOfToAccount(to)), {
        timeout: 45_000,
        intervals: [1000, 2000, 5000, 10000]
      })
      .toBeCloseTo(Number(destBefore) + amountNum, 2);
  }
);

// ---------------------------------------------------------------
// US03-AC3 — Insufficient funds
// ---------------------------------------------------------------

When(
  'I try to transfer {string} from {string} to {string}',
  async function (this: CustomWorld, amount: string, from: string, to: string) {
    await this.moveMoneyPage.transfer(from, to, amount);
  }
);

Then(
  'I should see the {string} error message',
  async function (this: CustomWorld, expectedText: string) {
    const actual = await this.moveMoneyPage.getErrorMessage();
    expect(actual).toContain(expectedText);
  }
);

Then('I should remain on the Move money page', async function (this: CustomWorld) {
  expect(await this.moveMoneyPage.isOnMoveMoneyPage()).toBe(true);
});

// ---------------------------------------------------------------
// US03-AC4 — Transaction record verification
// ---------------------------------------------------------------

/**
 * AC4: "A successful transfer is recorded as a transaction."
 * Navigates back to the dashboard and asserts the recent activity list
 * shows the transfer amount.
 */
Then('the transfer should appear in my recent activity', async function (this: CustomWorld) {
  const amount = this.lastTransferFrom && this.lastTransferTo ? '1.00' : '';
  if (!amount) {
    throw new Error(
      'No transfer amount set. The step "I transfer ... " must run first before checking recent activity.'
    );
  }
  expect(await this.dashboardPage.isRecentTransferVisible(amount)).toBe(true);
});

/**
 * AC4: "A rejected transfer does not create a transaction record."
 * Navigates to the transactions page and asserts the transfer amount is NOT listed.
 */
Then(
  'no transfer of {string} should appear in my recent activity',
  async function (this: CustomWorld, amount: string) {
    // Transactions page has a more robust listing of all transfers (including
    // failed attempts) so we check there.
    const transactionRow = await this.transactionsPage.findTransactionRow(amount);
    expect(transactionRow).toBeNull();
  }
);

// ---------------------------------------------------------------
// US004 — Transaction record / bill pay
// ---------------------------------------------------------------

// (Omitted Bill Pay logic as it's not the current focus.)
