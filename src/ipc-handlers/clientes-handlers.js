// src/ipc-handlers/clientes.js

const { ipcMain } = require('electron');

function registerClientesHandlers(models) {
    const { Cliente } = models;

    // Handler para obtener la lista COMPLETA de clientes
    ipcMain.handle('get-clientes', async () => {
        try {
            return await Cliente.findAll({ 
                order: [['nombre', 'ASC']],
                raw: true // Devuelve objetos simples, solucionando el error 'undefined'
            });
        } catch (error) {
            console.error("Error al obtener clientes:", error);
            return [];
        }
    });
    
    // 👇 --- ESTE ES EL HANDLER CLAVE --- 👇
    // Handler para buscar un cliente específico por su DNI. Usado por la Caja.
    ipcMain.handle('get-cliente-by-dni', async (event, dni) => {
        if (!dni || dni.trim() === '') return null;
        try {
            // Usamos raw: true para enviar un objeto limpio al frontend de la Caja.
            const cliente = await Cliente.findOne({ where: { dni: dni.trim() }, raw: true });
            return cliente; // Devuelve el objeto del cliente o null si no se encuentra
        } catch (error) {
            console.error("Error al buscar cliente por DNI:", error);
            return null; // En caso de error, devuelve null para que la caja sepa que falló
        }
    });

    // Handler para guardar (crear o actualizar) un cliente
    ipcMain.handle('guardar-cliente', async (event, clienteData) => {
        try {
            const { id, dni, nombre, apellido, descuento, cuit, condicionIva } = clienteData;

            if (!dni || !nombre || dni.trim() === '' || nombre.trim() === '') {
                return { success: false, message: 'El DNI y el Nombre son obligatorios.' };
            }

            const cleanData = {
                dni: dni.trim(),
                nombre: nombre.trim(),
                apellido: apellido?.trim(),
                descuento: parseFloat(descuento) || 0,
                cuit: cuit?.trim(),
                condicionIva: condicionIva?.trim()
            };

            if (id) {
                const cliente = await Cliente.findByPk(id);
                if (cliente) {
                    await cliente.update(cleanData);
                } else {
                    return { success: false, message: 'El cliente a actualizar no fue encontrado.' };
                }
            } else {
                await Cliente.create(cleanData);
            }
            return { success: true };
        } catch (error) {
            if (error.name === 'SequelizeUniqueConstraintError') {
                return { success: false, message: 'El DNI o CUIT ingresado ya existe.' };
            }
            console.error("Error al guardar cliente:", error);
            return { success: false, message: 'Ocurrió un error inesperado al guardar el cliente.' };
        }
    });

    // Handler para eliminar un cliente
    ipcMain.handle('eliminar-cliente', async (event, clienteId) => {
        try {
            const result = await Cliente.destroy({ where: { id: clienteId } });
            if (result > 0) {
                return { success: true };
            } else {
                return { success: false, message: 'No se encontró el cliente para eliminar.' };
            }
        } catch (error) {
            console.error("Error al eliminar cliente:", error);
            return { success: false, message: 'Error en la base de datos.' };
        }
    });
}

module.exports = { registerClientesHandlers };