<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Removes the per-user reminder-schedule preferences. These were never wired
 * into the reminder pipeline — hearing/task reminders are driven entirely by
 * each record's own `reminder_days`, and overdue-invoice reminders go to the
 * client. Keeping them only caused confusion, so the columns are dropped and
 * the settings page keeps just the (functional) delivery channels.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('notification_preferences', function (Blueprint $table) {
            $table->dropColumn(['hearing_reminder', 'task_due_reminder', 'invoice_reminder']);
        });
    }

    public function down(): void
    {
        Schema::table('notification_preferences', function (Blueprint $table) {
            $table->string('hearing_reminder')->default('1_day');
            $table->string('task_due_reminder')->default('1_day');
            $table->boolean('invoice_reminder')->default(true);
        });
    }
};
