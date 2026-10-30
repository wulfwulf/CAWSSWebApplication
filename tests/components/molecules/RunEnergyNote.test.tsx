import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RunEnergyNote } from '@/components/molecules/RunEnergyNote'

describe('RunEnergyNote', () => {
  it('shows the energy above idle and the CPU time when both are known', () => {
    // Arrange
    const props = { cpuSeconds: 120.5, energyWh: 0.0833 }

    // Act
    render(<RunEnergyNote {...props} />)

    // Assert
    expect(screen.getByText("Energy: 0.083 Wh above the server's idle power · CPU time: 2m")).toBeInTheDocument()
  })

  it('shows only the CPU time when the energy could not be measured', () => {
    // Arrange
    const props = { cpuSeconds: 45, energyWh: null }

    // Act
    render(<RunEnergyNote {...props} />)

    // Assert
    expect(screen.getByText('CPU time: 45s')).toBeInTheDocument()
  })

  it.each([
    { name: 'are null', cpuSeconds: null, energyWh: null },
    { name: 'are absent', cpuSeconds: undefined, energyWh: undefined },
  ])('renders nothing when both $name', ({ cpuSeconds, energyWh }) => {
    // Arrange
    const props = { cpuSeconds, energyWh }

    // Act
    const { container } = render(<RunEnergyNote {...props} />)

    // Assert
    expect(container).toBeEmptyDOMElement()
  })
})
