package com.courtbook.courtbook.booking;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import com.courtbook.courtbook.common.AppException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class BookingStateMachineTest {

    private final BookingStateMachine stateMachine = new BookingStateMachine();

    @Test
    void allowsValidTransitionsAndRejectsInvalidOnes() {
        Booking booking = new Booking();
        booking.setStatus(BookingStatus.HELD);

        stateMachine.transition(booking, BookingStatus.PENDING_PAYMENT);
        assertThat(booking.getStatus()).isEqualTo(BookingStatus.PENDING_PAYMENT);

        stateMachine.transition(booking, BookingStatus.CONFIRMED);
        assertThat(booking.getStatus()).isEqualTo(BookingStatus.CONFIRMED);

        assertThatThrownBy(() -> stateMachine.transition(booking, BookingStatus.EXPIRED))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> {
                    AppException appEx = (AppException) ex;
                    assertThat(appEx.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(appEx.getCode()).isEqualTo("INVALID_STATE_CHANGE");
                });

        stateMachine.transition(booking, BookingStatus.CANCELLED);
        stateMachine.transition(booking, BookingStatus.REFUNDED);
        assertThat(booking.getStatus()).isEqualTo(BookingStatus.REFUNDED);
    }
}
